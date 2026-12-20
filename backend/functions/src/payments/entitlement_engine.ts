import crypto from 'node:crypto';
import {
  DEFAULT_PLAN_CONFIG,
  type BusinessEntitlements,
  type PaymentProvider,
  type PlanDefinition,
  type PlanTier,
  type SubscriptionEvent,
  type SubscriptionRecord,
  type SubscriptionStatus,
} from '@fieldpro/shared-models';
import { getAdminDb } from '../config.js';
import { currentPeriodKey } from '../services/onboarding.js';
import { buildNotificationDoc } from '../services/notifications.js';
import type { NormalizedSubscriptionEvent } from './types.js';

const PRO_UNLOCKED_STATUSES = new Set<SubscriptionStatus>(['active', 'trialing', 'grace_period']);

/**
 * Pure server-side entitlement resolver.
 * Grants Pro features ONLY when planId == 'pro' and status is active, trialing, or grace_period.
 * Reverts cleanly to Free quotas on expiration/past_due without deleting any historical business data.
 */
export function resolveEntitlementsForStatus(
  planId: PlanTier,
  status: SubscriptionStatus,
  planConfigs: Record<PlanTier, PlanDefinition> = DEFAULT_PLAN_CONFIG,
): BusinessEntitlements {
  const effectivePro = planId === 'pro' && PRO_UNLOCKED_STATUSES.has(status);
  const base = effectivePro ? planConfigs.pro.entitlements : planConfigs.free.entitlements;
  return {
    ...base,
    status: effectivePro ? status : 'active',
  };
}

/**
 * Single-active-subscription guard preventing cross-platform double billing
 * (e.g., trying to subscribe via Stripe/Razorpay while already active on Google Play).
 */
export function assertNoCrossProviderConflict(
  existing: SubscriptionRecord | null,
  requestedProvider: Exclude<PaymentProvider, 'none'>,
): void {
  if (!existing) return;
  if (
    existing.planId === 'pro' &&
    PRO_UNLOCKED_STATUSES.has(existing.status) &&
    existing.provider !== 'none' &&
    existing.provider !== requestedProvider
  ) {
    throw new Error(
      `CONFLICT: This business already has an active Pro subscription managed by ${existing.provider}. Manage or cancel it there before switching providers.`,
    );
  }
}

export async function loadRuntimePlanConfig(): Promise<Record<PlanTier, PlanDefinition>> {
  const db = getAdminDb();
  const snap = await db.collection('platform_config').doc('plans').get();
  if (!snap.exists) {
    return DEFAULT_PLAN_CONFIG;
  }
  const data = snap.data() as Partial<Record<PlanTier, PlanDefinition>>;
  return {
    free: data.free ?? DEFAULT_PLAN_CONFIG.free,
    pro: data.pro ?? DEFAULT_PLAN_CONFIG.pro,
  };
}

/**
 * Atomically applies a verified payment/subscription event across:
 * 1. `subscription_events/{provider}_{providerEventId}` (idempotency guard)
 * 2. `subscriptions/{businessId}` (canonical cross-platform subscription record)
 * 3. `businesses/{businessId}.entitlements` (instant Web + Android entitlement sync)
 * 4. `audit_logs/{logId}` (immutable billing audit trail)
 * 5. `notifications/{notificationId}` (owner billing notification)
 */
export async function applySubscriptionEventAtomically(
  event: NormalizedSubscriptionEvent,
  now = new Date(),
): Promise<{ status: 'processed' | 'ignored_duplicate'; entitlements: BusinessEntitlements | null }> {
  const db = getAdminDb();
  const nowIso = now.toISOString();
  const eventDocId = `${event.provider}_${event.providerEventId}`;
  const planConfigs = await loadRuntimePlanConfig();

  return db.runTransaction(async (tx) => {
    const eventRef = db.collection('subscription_events').doc(eventDocId);
    const existingEvent = await tx.get(eventRef);
    if (existingEvent.exists) {
      return { status: 'ignored_duplicate', entitlements: null };
    }

    const bizRef = db.collection('businesses').doc(event.businessId);
    const bizSnap = await tx.get(bizRef);
    if (!bizSnap.exists) {
      throw new Error(`NOT_FOUND: Business ${event.businessId} does not exist.`);
    }
    const ownerUid = bizSnap.data()!.ownerUid as string;

    const subRef = db.collection('subscriptions').doc(event.businessId);
    const prevSubSnap = await tx.get(subRef);
    const prevSub = prevSubSnap.exists ? (prevSubSnap.data() as SubscriptionRecord) : null;

    const nextEntitlements = resolveEntitlementsForStatus(event.planId, event.status, planConfigs);

    const nextSubscription: SubscriptionRecord = {
      businessId: event.businessId,
      planId: nextEntitlements.planId,
      billingInterval: nextEntitlements.planId === 'pro' ? event.billingInterval : 'none',
      provider: nextEntitlements.planId === 'pro' ? event.provider : prevSub?.provider ?? event.provider,
      providerCustomerId: event.providerCustomerId ?? prevSub?.providerCustomerId ?? null,
      providerSubscriptionId:
        event.providerSubscriptionId ?? prevSub?.providerSubscriptionId ?? null,
      providerProductId: event.providerProductId ?? prevSub?.providerProductId ?? null,
      country: event.country,
      currency: event.currency,
      priceMinor: event.amountMinor,
      status: event.status,
      currentPeriodStart: event.currentPeriodStart ?? prevSub?.currentPeriodStart ?? nowIso,
      currentPeriodEnd: event.currentPeriodEnd ?? prevSub?.currentPeriodEnd ?? null,
      trialEnd: event.trialEnd ?? prevSub?.trialEnd ?? null,
      gracePeriodEnd: event.gracePeriodEnd ?? null,
      cancelAtPeriodEnd: event.cancelAtPeriodEnd ?? false,
      canceledAt: event.action === 'canceled' ? nowIso : prevSub?.canceledAt ?? null,
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    };

    const ledgerDoc: SubscriptionEvent = {
      eventId: eventDocId,
      businessId: event.businessId,
      provider: event.provider,
      providerEventId: event.providerEventId,
      eventType: event.eventType,
      amountMinor: event.amountMinor,
      currency: event.currency,
      status: 'processed',
      signatureVerified: event.signatureVerified,
      payloadSummary: event.payloadSummary,
      receivedAt: nowIso,
      processedAt: nowIso,
    };

    const auditId = `aud_${crypto.randomBytes(8).toString('hex')}`;
    const notification = buildNotificationDoc({
      businessId: event.businessId,
      recipientUid: ownerUid,
      category: 'subscription',
      title:
        event.action === 'activated'
          ? 'FieldPro Pro Activated'
          : event.action === 'renewed'
            ? 'Subscription Renewed'
            : event.action === 'grace_period' || event.action === 'payment_failed'
              ? 'Action Required: Subscription Payment Failed'
              : event.action === 'canceled'
                ? 'Subscription Cancellation Scheduled'
                : 'Subscription Updated',
      body: `Plan: ${nextEntitlements.planId.toUpperCase()} (${event.status}) via ${event.provider}. Synced across Web and Android.`,
      deepLink: '/subscription',
      pushDispatched: false,
      now,
    });

    tx.set(eventRef, ledgerDoc);
    tx.set(subRef, nextSubscription);
    tx.update(bizRef, {
      entitlements: nextEntitlements,
      updatedAt: nowIso,
    });
    tx.set(db.collection('audit_logs').doc(auditId), {
      logId: auditId,
      businessId: event.businessId,
      actorUid: 'system',
      actorRole: 'system',
      action: `subscription.${event.action}`,
      resourceType: 'subscription',
      resourceId: event.businessId,
      metadata: {
        provider: event.provider,
        eventType: event.eventType,
        planId: nextEntitlements.planId,
        status: event.status,
        amountMinor: event.amountMinor,
        currency: event.currency,
      },
      ipHash: null,
      createdAt: nowIso,
    });
    tx.set(db.collection('notifications').doc(notification.notificationId), notification);

    return { status: 'processed', entitlements: nextEntitlements };
  });
}

/**
 * Cloud Scheduler job (1st of each month 00:05 UTC): rolls over monthly Free/Pro counters.
 */
export async function rolloverMonthlyUsageCounters(now = new Date()): Promise<number> {
  const db = getAdminDb();
  const nextPeriod = currentPeriodKey(now);
  const nowIso = now.toISOString();
  const snap = await db.collection('businesses').where('status', '==', 'active').limit(500).get();

  let updated = 0;
  for (const bizDoc of snap.docs) {
    const usage = bizDoc.data().usage as { periodKey?: string } | undefined;
    if (usage?.periodKey === nextPeriod) continue;
    await bizDoc.ref.update({
      'usage.periodKey': nextPeriod,
      'usage.monthlyJobs': 0,
      'usage.monthlyQuotations': 0,
      'usage.monthlyInvoices': 0,
      updatedAt: nowIso,
    });
    updated += 1;
  }
  return updated;
}

/**
 * Cloud Scheduler job (hourly): downgrades expired grace-period subscriptions back to Free.
 * Historical business records are NEVER deleted.
 */
export async function expireGracePeriodSubscriptions(now = new Date()): Promise<number> {
  const db = getAdminDb();
  const nowIso = now.toISOString();
  const snap = await db
    .collection('subscriptions')
    .where('status', '==', 'grace_period')
    .where('gracePeriodEnd', '<=', nowIso)
    .limit(100)
    .get();

  let expiredCount = 0;
  for (const subDoc of snap.docs) {
    const sub = subDoc.data() as SubscriptionRecord;
    await applySubscriptionEventAtomically(
      {
        provider: sub.provider === 'none' ? 'stripe' : sub.provider,
        providerEventId: `grace_expired_${sub.businessId}_${nowIso.slice(0, 13)}`,
        eventType: 'system.grace_period_expired',
        action: 'expired',
        businessId: sub.businessId,
        planId: 'free',
        billingInterval: 'none',
        country: sub.country,
        currency: sub.currency,
        amountMinor: 0,
        status: 'expired',
        signatureVerified: true,
        payloadSummary: { previousStatus: sub.status },
      },
      now,
    );
    expiredCount += 1;
  }
  return expiredCount;
}
