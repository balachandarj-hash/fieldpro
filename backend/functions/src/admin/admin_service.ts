import crypto from 'node:crypto';
import type {
  AuditLog,
  Business,
  PlanDefinition,
  PlanTier,
  SubscriptionEvent,
  SubscriptionRecord,
  SupportConversation,
  UserProfile,
} from '@fieldpro/shared-models';
import { DEFAULT_PLAN_CONFIG } from '@fieldpro/shared-models';
import { getAdminDb } from '../config.js';
import { buildNotificationDoc, dispatchPushToUser } from '../services/notifications.js';

export const SUPER_ADMIN_EMAIL = 'ecopower2026@gmail.com';
const DEFAULT_INR_PER_USD = 84;

export interface PlatformFeatureFlags {
  aiSupportEnabled: boolean;
  referralsEnabled: boolean;
  tamilBetaEnabled: boolean;
  maintenanceBanner: string | null;
  updatedAt: string;
}

export const DEFAULT_FEATURE_FLAGS: PlatformFeatureFlags = {
  aiSupportEnabled: true,
  referralsEnabled: true,
  tamilBetaEnabled: true,
  maintenanceBanner: null,
  updatedAt: new Date(0).toISOString(),
};

export interface PlatformKpiSnapshot {
  generatedAt: string;
  totalBusinesses: number;
  activeBusinesses: number;
  suspendedBusinesses: number;
  totalUsers: number;
  activeUsers: number;
  freeSubscriptions: number;
  proSubscriptions: number;
  trialingSubscriptions: number;
  gracePeriodSubscriptions: number;
  mrrInrMinor: number;
  mrrUsdMinor: number;
  normalizedTotalMrrUsdMinor: number;
  revenueByCountry: {
    IN: {
      businesses: number;
      proBusinesses: number;
      mrrMinor: number;
      collected30dMinor: number;
      currency: 'INR';
    };
    US: {
      businesses: number;
      proBusinesses: number;
      mrrMinor: number;
      collected30dMinor: number;
      currency: 'USD';
    };
  };
  paymentFailures30d: number;
  cancellations30d: number;
  retentionRatePct: number;
  acquisitionSources: Record<string, number>;
  productUsage: {
    totalCustomers: number;
    monthlyJobs: number;
    monthlyQuotations: number;
    monthlyInvoices: number;
    activeTechnicians: number;
  };
  supportMetrics: {
    totalTickets: number;
    aiActive: number;
    escalatedOpen: number;
    inReview: number;
    resolvedOrClosed: number;
    criticalOpen: number;
  };
  systemHealth: {
    status: 'healthy' | 'degraded';
    databaseId: string;
    region: string;
    webhookFailureRatePct: number;
    activeGracePeriods: number;
    unresolvedCriticalTickets: number;
  };
}

export interface AuthTokenLike {
  uid?: string;
  token?: {
    email?: string;
    email_verified?: boolean;
    super_admin?: boolean;
  };
}

/**
 * Strict server-side Super Admin authorization check.
 * Never trusts client-provided role flags.
 */
export function isSuperAdminAuth(auth: AuthTokenLike | null | undefined): boolean {
  if (!auth?.uid || auth.token?.email_verified !== true) return false;
  if (auth.token.super_admin === true) return true;
  return (auth.token.email ?? '').toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function assertSuperAdminAuth(auth: AuthTokenLike | null | undefined): {
  uid: string;
  email: string;
} {
  if (!isSuperAdminAuth(auth) || !auth?.uid || !auth.token?.email) {
    throw new Error('PERMISSION_DENIED: Verified Platform Super Admin credentials required.');
  }
  return { uid: auth.uid, email: auth.token.email };
}

/**
 * Pure deterministic KPI aggregator for platform analytics and daily metric rollups.
 */
export function computePlatformKpis(params: {
  businesses: Business[];
  users: UserProfile[];
  subscriptions: SubscriptionRecord[];
  subscriptionEvents: SubscriptionEvent[];
  supportConversations: Array<Omit<SupportConversation, 'messages'>>;
  planConfig?: Record<PlanTier, PlanDefinition>;
  now?: Date;
  inrPerUsd?: number;
}): PlatformKpiSnapshot {
  const now = params.now ?? new Date();
  const thirtyDaysAgoMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const plans = params.planConfig ?? DEFAULT_PLAN_CONFIG;
  const inrPerUsd = params.inrPerUsd ?? DEFAULT_INR_PER_USD;

  const activeBusinesses = params.businesses.filter((b) => b.status === 'active').length;
  const suspendedBusinesses = params.businesses.filter((b) => b.status === 'suspended').length;
  const activeUsers = params.users.filter((u) => u.emailVerified).length;

  const businessById = new Map<string, Business>();
  for (const b of params.businesses) {
    businessById.set(b.businessId, b);
  }

  let freeSubscriptions = 0;
  let proSubscriptions = 0;
  let trialingSubscriptions = 0;
  let gracePeriodSubscriptions = 0;
  let mrrInrMinor = 0;
  let mrrUsdMinor = 0;
  let proBusinessesIn = 0;
  let proBusinessesUs = 0;

  for (const sub of params.subscriptions) {
    const isPayingPro =
      sub.planId === 'pro' && (sub.status === 'active' || sub.status === 'grace_period');
    const isTrialPro = sub.planId === 'pro' && sub.status === 'trialing';

    if (sub.status === 'trialing') trialingSubscriptions += 1;
    if (sub.status === 'grace_period') gracePeriodSubscriptions += 1;

    if (isPayingPro || isTrialPro) {
      proSubscriptions += 1;
      const country = sub.country ?? businessById.get(sub.businessId)?.country ?? 'IN';
      if (country === 'IN') proBusinessesIn += 1;
      else proBusinessesUs += 1;

      if (isPayingPro) {
        const regional = plans.pro.pricing[country];
        const monthlyContribution =
          sub.billingInterval === 'annual'
            ? Math.round(regional.annualMinor / 12)
            : regional.monthlyMinor;
        if (country === 'IN') {
          mrrInrMinor += monthlyContribution;
        } else {
          mrrUsdMinor += monthlyContribution;
        }
      }
    } else {
      freeSubscriptions += 1;
    }
  }

  const unmappedBusinesses = Math.max(0, params.businesses.length - params.subscriptions.length);
  freeSubscriptions += unmappedBusinesses;

  let paymentFailures30d = 0;
  let cancellations30d = 0;
  let processedEvents30d = 0;
  let failedProcessingEvents30d = 0;
  let collectedIn30dMinor = 0;
  let collectedUs30dMinor = 0;

  for (const ev of params.subscriptionEvents) {
    const evTime = Date.parse(ev.processedAt);
    if (Number.isNaN(evTime) || evTime < thirtyDaysAgoMs) continue;

    processedEvents30d += 1;
    if (ev.status === 'failed') failedProcessingEvents30d += 1;
    if (ev.eventType === 'payment_failed') paymentFailures30d += 1;
    if (ev.eventType === 'subscription_canceled' || ev.eventType === 'subscription_expired') {
      cancellations30d += 1;
    }
    if (
      (ev.eventType === 'payment_succeeded' ||
        ev.eventType === 'subscription_activated' ||
        ev.eventType === 'subscription_renewed') &&
      typeof ev.amountMinor === 'number' &&
      ev.amountMinor > 0
    ) {
      if (ev.currency === 'INR') collectedIn30dMinor += ev.amountMinor;
      else if (ev.currency === 'USD') collectedUs30dMinor += ev.amountMinor;
    }
  }

  const retentionDenominator = proSubscriptions + cancellations30d;
  const retentionRatePct =
    retentionDenominator === 0
      ? 100
      : Math.round((proSubscriptions / retentionDenominator) * 1000) / 10;

  const acquisitionSources: Record<string, number> = {};
  const productUsage = {
    totalCustomers: 0,
    monthlyJobs: 0,
    monthlyQuotations: 0,
    monthlyInvoices: 0,
    activeTechnicians: 0,
  };

  let businessesIn = 0;
  let businessesUs = 0;

  for (const biz of params.businesses) {
    if (biz.country === 'IN') businessesIn += 1;
    else businessesUs += 1;

    const src = biz.acquisitionSource || 'direct';
    acquisitionSources[src] = (acquisitionSources[src] ?? 0) + 1;

    productUsage.totalCustomers += biz.usage?.totalCustomers ?? 0;
    productUsage.monthlyJobs += biz.usage?.monthlyJobs ?? 0;
    productUsage.monthlyQuotations += biz.usage?.monthlyQuotations ?? 0;
    productUsage.monthlyInvoices += biz.usage?.monthlyInvoices ?? 0;
    productUsage.activeTechnicians += biz.usage?.activeTechnicians ?? 0;
  }

  let aiActive = 0;
  let escalatedOpen = 0;
  let inReview = 0;
  let resolvedOrClosed = 0;
  let criticalOpen = 0;

  for (const ticket of params.supportConversations) {
    if (ticket.status === 'ai_active') aiActive += 1;
    else if (ticket.status === 'escalated_open') escalatedOpen += 1;
    else if (ticket.status === 'in_review') inReview += 1;
    else resolvedOrClosed += 1;

    if (
      ticket.priority === 'critical' &&
      (ticket.status === 'escalated_open' || ticket.status === 'in_review')
    ) {
      criticalOpen += 1;
    }
  }

  const webhookFailureRatePct =
    processedEvents30d === 0
      ? 0
      : Math.round((failedProcessingEvents30d / processedEvents30d) * 1000) / 10;

  const normalizedTotalMrrUsdMinor = mrrUsdMinor + Math.round(mrrInrMinor / inrPerUsd);

  return {
    generatedAt: now.toISOString(),
    totalBusinesses: params.businesses.length,
    activeBusinesses,
    suspendedBusinesses,
    totalUsers: params.users.length,
    activeUsers,
    freeSubscriptions,
    proSubscriptions,
    trialingSubscriptions,
    gracePeriodSubscriptions,
    mrrInrMinor,
    mrrUsdMinor,
    normalizedTotalMrrUsdMinor,
    revenueByCountry: {
      IN: {
        businesses: businessesIn,
        proBusinesses: proBusinessesIn,
        mrrMinor: mrrInrMinor,
        collected30dMinor: collectedIn30dMinor,
        currency: 'INR',
      },
      US: {
        businesses: businessesUs,
        proBusinesses: proBusinessesUs,
        mrrMinor: mrrUsdMinor,
        collected30dMinor: collectedUs30dMinor,
        currency: 'USD',
      },
    },
    paymentFailures30d,
    cancellations30d,
    retentionRatePct,
    acquisitionSources,
    productUsage,
    supportMetrics: {
      totalTickets: params.supportConversations.length,
      aiActive,
      escalatedOpen,
      inReview,
      resolvedOrClosed,
      criticalOpen,
    },
    systemHealth: {
      status: webhookFailureRatePct > 5 || criticalOpen > 0 ? 'degraded' : 'healthy',
      databaseId: 'fieldpro-db',
      region: 'us-east1',
      webhookFailureRatePct,
      activeGracePeriods: gracePeriodSubscriptions,
      unresolvedCriticalTickets: criticalOpen,
    },
  };
}

/**
 * Validates runtime plan pricing & entitlement updates before persisting to `platform_config/plans`.
 */
export function validatePlanConfigUpdate(input: {
  free: PlanDefinition;
  pro: PlanDefinition;
}): { free: PlanDefinition; pro: PlanDefinition } {
  const { free, pro } = input;
  if (free.planId !== 'free' || pro.planId !== 'pro') {
    throw new Error('Plan definitions must preserve planId "free" and "pro".');
  }
  if (free.pricing.IN.monthlyMinor !== 0 || free.pricing.US.monthlyMinor !== 0) {
    throw new Error('Free plan pricing must remain 0 in both INR and USD.');
  }
  if (
    !Number.isInteger(pro.pricing.IN.monthlyMinor) ||
    pro.pricing.IN.monthlyMinor <= 0 ||
    !Number.isInteger(pro.pricing.IN.annualMinor) ||
    pro.pricing.IN.annualMinor <= 0 ||
    !Number.isInteger(pro.pricing.US.monthlyMinor) ||
    pro.pricing.US.monthlyMinor <= 0 ||
    !Number.isInteger(pro.pricing.US.annualMinor) ||
    pro.pricing.US.annualMinor <= 0
  ) {
    throw new Error('Pro plan monthly and annual prices must be positive minor-unit integers.');
  }
  if (pro.trialDays < 0 || pro.trialDays > 60) {
    throw new Error('Pro trialDays must be between 0 and 60.');
  }
  if (
    free.entitlements.maxCustomers < 1 ||
    free.entitlements.maxMonthlyJobs < 1 ||
    free.entitlements.maxMonthlyQuotations < 1 ||
    free.entitlements.maxMonthlyInvoices < 1 ||
    free.entitlements.maxTechnicians < 1
  ) {
    throw new Error('Free plan quota ceilings must be positive integers.');
  }
  if (
    pro.entitlements.maxCustomers < free.entitlements.maxCustomers ||
    pro.entitlements.maxMonthlyJobs < free.entitlements.maxMonthlyJobs ||
    pro.entitlements.maxTechnicians < free.entitlements.maxTechnicians
  ) {
    throw new Error('Pro plan quotas must be greater than or equal to Free plan quotas.');
  }
  return { free, pro };
}

async function writeAdminAuditLog(params: {
  actorUid: string;
  action: string;
  resourceType: string;
  resourceId: string;
  businessId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  const db = getAdminDb();
  const logId = `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const entry: AuditLog = {
    logId,
    businessId: params.businessId ?? null,
    actorUid: params.actorUid,
    actorRole: 'super_admin',
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    metadata: params.metadata ?? {},
    createdAt: new Date().toISOString(),
  };
  await db.collection('audit_logs').doc(logId).set(entry);
}

/**
 * Loads live Firestore collections and computes the latest platform KPI snapshot.
 * Also persists the rollup to `platform_config/daily_metrics`.
 */
export async function rollupPlatformMetricsSnapshot(persist = true): Promise<PlatformKpiSnapshot> {
  const db = getAdminDb();
  const [bizSnap, usersSnap, subsSnap, eventsSnap, ticketsSnap, plansSnap] = await Promise.all([
    db.collection('businesses').limit(1000).get(),
    db.collection('users').limit(2000).get(),
    db.collection('subscriptions').limit(1000).get(),
    db.collection('subscription_events').orderBy('processedAt', 'desc').limit(1000).get(),
    db.collection('support_conversations').limit(1000).get(),
    db.collection('platform_config').doc('plans').get(),
  ]);

  const plans = plansSnap.exists
    ? ({
        free: (plansSnap.data() as { free?: PlanDefinition }).free ?? DEFAULT_PLAN_CONFIG.free,
        pro: (plansSnap.data() as { pro?: PlanDefinition }).pro ?? DEFAULT_PLAN_CONFIG.pro,
      } satisfies Record<PlanTier, PlanDefinition>)
    : DEFAULT_PLAN_CONFIG;

  const snapshot = computePlatformKpis({
    businesses: bizSnap.docs.map((d) => d.data() as Business),
    users: usersSnap.docs.map((d) => d.data() as UserProfile),
    subscriptions: subsSnap.docs.map((d) => d.data() as SubscriptionRecord),
    subscriptionEvents: eventsSnap.docs.map((d) => d.data() as SubscriptionEvent),
    supportConversations: ticketsSnap.docs.map((d) => d.data() as Omit<SupportConversation, 'messages'>),
    planConfig: plans,
  });

  if (persist) {
    await db.collection('platform_config').doc('daily_metrics').set(snapshot, { merge: true });
  }
  return snapshot;
}

export async function updatePlatformPlansConfig(params: {
  actorUid: string;
  free: PlanDefinition;
  pro: PlanDefinition;
}): Promise<{ updatedAt: string }> {
  const validated = validatePlanConfigUpdate({ free: params.free, pro: params.pro });
  const nowIso = new Date().toISOString();
  const db = getAdminDb();

  await db.collection('platform_config').doc('plans').set({
    free: validated.free,
    pro: validated.pro,
    updatedAt: nowIso,
  });

  await writeAdminAuditLog({
    actorUid: params.actorUid,
    action: 'admin.pricing_config_updated',
    resourceType: 'platform_config',
    resourceId: 'plans',
    metadata: {
      inMonthlyMinor: validated.pro.pricing.IN.monthlyMinor,
      inAnnualMinor: validated.pro.pricing.IN.annualMinor,
      usMonthlyMinor: validated.pro.pricing.US.monthlyMinor,
      usAnnualMinor: validated.pro.pricing.US.annualMinor,
      trialDays: validated.pro.trialDays,
    },
  });

  return { updatedAt: nowIso };
}

export async function updatePlatformFeatureFlags(params: {
  actorUid: string;
  aiSupportEnabled: boolean;
  referralsEnabled: boolean;
  tamilBetaEnabled: boolean;
  maintenanceBanner: string | null;
}): Promise<PlatformFeatureFlags> {
  const nowIso = new Date().toISOString();
  const trimmedBanner = params.maintenanceBanner?.trim() || null;
  if (trimmedBanner && trimmedBanner.length > 240) {
    throw new Error('maintenanceBanner must be 240 characters or fewer.');
  }

  const nextFlags: PlatformFeatureFlags = {
    aiSupportEnabled: Boolean(params.aiSupportEnabled),
    referralsEnabled: Boolean(params.referralsEnabled),
    tamilBetaEnabled: Boolean(params.tamilBetaEnabled),
    maintenanceBanner: trimmedBanner,
    updatedAt: nowIso,
  };

  await getAdminDb().collection('platform_config').doc('feature_flags').set(nextFlags);
  await writeAdminAuditLog({
    actorUid: params.actorUid,
    action: 'admin.feature_flags_updated',
    resourceType: 'platform_config',
    resourceId: 'feature_flags',
    metadata: {
      aiSupportEnabled: nextFlags.aiSupportEnabled,
      referralsEnabled: nextFlags.referralsEnabled,
      tamilBetaEnabled: nextFlags.tamilBetaEnabled,
      hasMaintenanceBanner: Boolean(nextFlags.maintenanceBanner),
    },
  });

  return nextFlags;
}

export async function updateSupportTicketAdmin(params: {
  actorUid: string;
  conversationId: string;
  status: SupportConversation['status'];
  replyMessage?: string | null;
}): Promise<{ conversationId: string; status: SupportConversation['status']; updatedAt: string }> {
  const db = getAdminDb();
  const convRef = db.collection('support_conversations').doc(params.conversationId);
  const convSnap = await convRef.get();
  if (!convSnap.exists) {
    throw new Error('Support conversation not found.');
  }
  const conv = convSnap.data() as Omit<SupportConversation, 'messages'>;
  const nowIso = new Date().toISOString();

  await convRef.update({
    status: params.status,
    assignedAdminUid: params.actorUid,
    updatedAt: nowIso,
  });

  const cleanReply = params.replyMessage?.trim() ?? '';
  if (cleanReply.length > 0) {
    const msgId = `msg_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    await convRef.collection('messages').doc(msgId).set({
      messageId: msgId,
      authorUid: params.actorUid,
      sender: 'support_agent',
      content: cleanReply.slice(0, 4000),
      citations: [],
      createdAt: nowIso,
    });

    const title = `Support update (${conv.ticketNumber ?? conv.subject.slice(0, 32)})`;
    const body = cleanReply.slice(0, 160);
    const pushRes = await dispatchPushToUser({
      uid: conv.userUid,
      title,
      body,
      deepLink: '/support',
      channelId: 'support_updates',
    });
    const ntf = buildNotificationDoc({
      businessId: conv.businessId,
      recipientUid: conv.userUid,
      category: 'support',
      title,
      body,
      deepLink: '/support',
      pushDispatched: pushRes.sentCount > 0,
    });
    await db.collection('notifications').doc(ntf.notificationId).set(ntf);
  }

  await writeAdminAuditLog({
    actorUid: params.actorUid,
    action: 'admin.support_ticket_updated',
    resourceType: 'support_conversation',
    resourceId: params.conversationId,
    businessId: conv.businessId,
    metadata: {
      previousStatus: conv.status,
      nextStatus: params.status,
      replied: cleanReply.length > 0,
    },
  });

  return { conversationId: params.conversationId, status: params.status, updatedAt: nowIso };
}

export async function broadcastSystemNotification(params: {
  actorUid: string;
  title: string;
  body: string;
  targetPlan: 'all' | 'free' | 'pro';
  deepLink?: string;
}): Promise<{ deliveredCount: number; pushedCount: number }> {
  const title = params.title.trim();
  const body = params.body.trim();
  if (title.length < 3 || title.length > 140) {
    throw new Error('Notification title must be between 3 and 140 characters.');
  }
  if (body.length < 5 || body.length > 500) {
    throw new Error('Notification body must be between 5 and 500 characters.');
  }

  const db = getAdminDb();
  const bizSnap = await db.collection('businesses').where('status', '==', 'active').limit(500).get();

  const targets = bizSnap.docs
    .map((d) => d.data() as Business)
    .filter((b) => params.targetPlan === 'all' || b.entitlements.planId === params.targetPlan);

  let deliveredCount = 0;
  let pushedCount = 0;
  const deepLink = params.deepLink?.trim() || '/notifications';

  for (const biz of targets) {
    const pushRes = await dispatchPushToUser({
      uid: biz.ownerUid,
      title,
      body,
      deepLink,
      channelId: 'support_updates',
    });
    if (pushRes.sentCount > 0) pushedCount += 1;

    const ntf = buildNotificationDoc({
      businessId: biz.businessId,
      recipientUid: biz.ownerUid,
      category: 'system',
      title,
      body,
      deepLink,
      pushDispatched: pushRes.sentCount > 0,
    });
    await db.collection('notifications').doc(ntf.notificationId).set(ntf);
    deliveredCount += 1;
  }

  await writeAdminAuditLog({
    actorUid: params.actorUid,
    action: 'admin.system_notification_broadcast',
    resourceType: 'notifications',
    resourceId: `broadcast_${Date.now()}`,
    metadata: {
      targetPlan: params.targetPlan,
      title,
      deliveredCount,
      pushedCount,
    },
  });

  return { deliveredCount, pushedCount };
}
