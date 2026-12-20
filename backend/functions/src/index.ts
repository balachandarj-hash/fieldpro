import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onMessagePublished } from 'firebase-functions/v2/pubsub';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import type { Business, Membership, ServiceJob, SubscriptionRecord } from '@fieldpro/shared-models';
import { DEFAULT_DATABASE_ID, getAdminDb } from './config.js';
import { provisionBusinessWorkspace } from './services/onboarding.js';
import { inviteTeamMember } from './services/membership.js';
import {
  buildNotificationDoc,
  detectJobNotificationIntents,
  dispatchDueRemindersNow,
  dispatchPushToUser,
  sweepOverdueInvoicesNow,
} from './services/notifications.js';
import {
  applySubscriptionEventAtomically,
  assertNoCrossProviderConflict,
  expireGracePeriodSubscriptions,
  loadRuntimePlanConfig,
  rolloverMonthlyUsageCounters,
} from './payments/entitlement_engine.js';
import {
  cancelRazorpaySubscription,
  createRazorpaySubscriptionSession,
  normalizeRazorpayWebhookEvent,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from './payments/razorpay_adapter.js';
import {
  cancelStripeSubscription,
  createStripeCheckoutSession,
  createStripeCustomerPortalSession,
  normalizeStripeWebhookEvent,
  verifyStripeWebhookSignature,
} from './payments/stripe_adapter.js';
import {
  decodeGooglePlayRtdnMessage,
  fetchGooglePlaySubscriptionV2,
  normalizeGooglePlaySubscriptionV2,
} from './payments/google_play_adapter.js';
import { processSupportAssistantTurn } from './ai/support_assistant.js';
import { verifyUnsubscribeToken } from './marketing/email_service.js';
import {
  assertSuperAdminAuth,
  broadcastSystemNotification,
  rollupPlatformMetricsSnapshot,
  updatePlatformFeatureFlags,
  updatePlatformPlansConfig,
  updateSupportTicketAdmin,
} from './admin/admin_service.js';
import { initiateWorkspaceDeletion } from './services/compliance.js';

// ---- Secret Manager Definitions (NEVER hardcoded or shipped to clients) ----
const RAZORPAY_KEY_ID = defineSecret('RAZORPAY_KEY_ID');
const RAZORPAY_KEY_SECRET = defineSecret('RAZORPAY_KEY_SECRET');
const RAZORPAY_WEBHOOK_SECRET = defineSecret('RAZORPAY_WEBHOOK_SECRET');
const STRIPE_SECRET_KEY = defineSecret('STRIPE_SECRET_KEY');
const STRIPE_WEBHOOK_SECRET = defineSecret('STRIPE_WEBHOOK_SECRET');
const GOOGLE_PLAY_ACCESS_TOKEN = defineSecret('GOOGLE_PLAY_ACCESS_TOKEN');
const GEMINI_API_KEY = defineSecret('GEMINI_API_KEY');
const UNSUBSCRIBE_SECRET = defineSecret('UNSUBSCRIBE_SECRET');

// ---- Onboarding & Membership Callables ----

export const completeBusinessOnboarding = onCall(
  { region: 'us-east1', enforceAppCheck: false },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'You must be signed in to complete onboarding.');
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        'failed-precondition',
        'Please verify your email address before creating a business workspace.',
      );
    }

    const email = request.auth.token.email ?? '';
    const displayName =
      (request.auth.token.name as string | undefined) ?? email.split('@')[0] ?? 'Owner';

    try {
      const bundle = await provisionBusinessWorkspace({
        uid: request.auth.uid,
        userEmail: email,
        displayName,
        rawPayload: request.data,
      });

      return {
        businessId: bundle.business.businessId,
        membershipId: bundle.membership.membershipId,
        planId: bundle.subscription.planId,
        currency: bundle.business.currency,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Onboarding failed';
      throw new HttpsError('invalid-argument', msg);
    }
  },
);

export const inviteBusinessMember = onCall(
  { region: 'us-east1', enforceAppCheck: false },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Authentication required.');
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError('failed-precondition', 'Verified email required.');
    }

    const { businessId, inviteeEmail, inviteeName, role } = (request.data ?? {}) as {
      businessId?: string;
      inviteeEmail?: string;
      inviteeName?: string;
      role?: 'business_admin' | 'technician';
    };

    if (
      !businessId ||
      !inviteeEmail ||
      !inviteeName ||
      (role !== 'business_admin' && role !== 'technician')
    ) {
      throw new HttpsError('invalid-argument', 'Missing or invalid invitation parameters.');
    }

    try {
      return await inviteTeamMember({
        businessId,
        inviterUid: request.auth.uid,
        inviteeEmail,
        inviteeName,
        role,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invite failed';
      if (msg.startsWith('PERMISSION_DENIED')) {
        throw new HttpsError('permission-denied', msg);
      }
      if (msg.startsWith('QUOTA_EXCEEDED')) {
        throw new HttpsError('resource-exhausted', msg);
      }
      throw new HttpsError('invalid-argument', msg);
    }
  },
);

// ---- Helper: Verify caller is Business Owner ----

async function assertBusinessOwner(businessId: string, uid: string): Promise<Business> {
  const db = getAdminDb();
  const memSnap = await db.collection('memberships').doc(`${businessId}_${uid}`).get();
  if (!memSnap.exists) {
    throw new HttpsError('permission-denied', 'Caller is not a member of this business.');
  }
  const mem = memSnap.data() as Membership;
  if (mem.status !== 'active' || mem.role !== 'business_owner') {
    throw new HttpsError(
      'permission-denied',
      'Only the Business Owner can manage subscription billing.',
    );
  }
  const bizSnap = await db.collection('businesses').doc(businessId).get();
  if (!bizSnap.exists) {
    throw new HttpsError('not-found', 'Business not found.');
  }
  return bizSnap.data() as Business;
}

// ---- Subscription Checkout & Management Callables ----

export const createSubscriptionCheckout = onCall(
  {
    region: 'us-east1',
    secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, STRIPE_SECRET_KEY],
  },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }
    const { businessId, interval, successUrl, cancelUrl } = (request.data ?? {}) as {
      businessId?: string;
      interval?: 'monthly' | 'annual';
      successUrl?: string;
      cancelUrl?: string;
    };
    if (!businessId || (interval !== 'monthly' && interval !== 'annual')) {
      throw new HttpsError('invalid-argument', 'Valid businessId and interval required.');
    }

    const business = await assertBusinessOwner(businessId, request.auth.uid);
    const db = getAdminDb();
    const existingSubSnap = await db.collection('subscriptions').doc(businessId).get();
    const existingSub = existingSubSnap.exists
      ? (existingSubSnap.data() as SubscriptionRecord)
      : null;

    const targetProvider = business.country === 'IN' ? 'razorpay' : 'stripe';
    try {
      assertNoCrossProviderConflict(existingSub, targetProvider);
    } catch (err) {
      throw new HttpsError('failed-precondition', err instanceof Error ? err.message : 'Conflict');
    }

    const plans = await loadRuntimePlanConfig();
    const regional = plans.pro.pricing[business.country];

    if (business.country === 'IN') {
      const planId =
        interval === 'annual' ? regional.razorpayAnnualPlanId : regional.razorpayMonthlyPlanId;
      if (!planId) {
        throw new HttpsError(
          'failed-precondition',
          'Razorpay Plan ID is not yet configured in platform_config/plans.',
        );
      }
      return createRazorpaySubscriptionSession(
        {
          businessId,
          ownerUid: request.auth.uid,
          ownerEmail: request.auth.token.email ?? business.email,
          businessName: business.name,
          country: 'IN',
          currency: 'INR',
          interval,
          providerPlanOrPriceId: planId,
          successUrl: successUrl ?? 'https://fieldpro.app/subscription?status=success',
          cancelUrl: cancelUrl ?? 'https://fieldpro.app/subscription?status=canceled',
        },
        {
          keyId: RAZORPAY_KEY_ID.value(),
          keySecret: RAZORPAY_KEY_SECRET.value(),
        },
      );
    }

    const priceId =
      interval === 'annual' ? regional.stripeAnnualPriceId : regional.stripeMonthlyPriceId;
    if (!priceId) {
      throw new HttpsError(
        'failed-precondition',
        'Stripe Price ID is not yet configured in platform_config/plans.',
      );
    }
    return createStripeCheckoutSession(
      {
        businessId,
        ownerUid: request.auth.uid,
        ownerEmail: request.auth.token.email ?? business.email,
        businessName: business.name,
        country: 'US',
        currency: 'USD',
        interval,
        providerPlanOrPriceId: priceId,
        successUrl: successUrl ?? 'https://fieldpro.app/subscription?status=success',
        cancelUrl: cancelUrl ?? 'https://fieldpro.app/subscription?status=canceled',
      },
      STRIPE_SECRET_KEY.value(),
    );
  },
);

export const verifyRazorpayCheckout = onCall(
  { region: 'us-east1', secrets: [RAZORPAY_KEY_SECRET] },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }
    const { businessId, paymentId, subscriptionId, signature, interval } = (request.data ??
      {}) as {
      businessId?: string;
      paymentId?: string;
      subscriptionId?: string;
      signature?: string;
      interval?: 'monthly' | 'annual';
    };
    if (!businessId || !paymentId || !subscriptionId || !signature) {
      throw new HttpsError('invalid-argument', 'Missing Razorpay verification fields.');
    }

    await assertBusinessOwner(businessId, request.auth.uid);
    const valid = verifyRazorpayCheckoutSignature({
      paymentId,
      subscriptionId,
      signature,
      keySecret: RAZORPAY_KEY_SECRET.value(),
    });
    if (!valid) {
      throw new HttpsError('permission-denied', 'Invalid Razorpay payment signature.');
    }

    const plans = await loadRuntimePlanConfig();
    const billingInterval = interval === 'annual' ? 'annual' : 'monthly';
    const amountMinor =
      billingInterval === 'annual'
        ? plans.pro.pricing.IN.annualMinor
        : plans.pro.pricing.IN.monthlyMinor;

    return applySubscriptionEventAtomically({
      provider: 'razorpay',
      providerEventId: `checkout_${paymentId}`,
      eventType: 'checkout.verified',
      action: 'activated',
      businessId,
      planId: 'pro',
      billingInterval,
      country: 'IN',
      currency: 'INR',
      amountMinor,
      status: 'active',
      providerSubscriptionId: subscriptionId,
      signatureVerified: true,
      payloadSummary: { paymentId, subscriptionId },
    });
  },
);

export const createStripeBillingPortal = onCall(
  { region: 'us-east1', secrets: [STRIPE_SECRET_KEY] },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }
    const { businessId, returnUrl } = (request.data ?? {}) as {
      businessId?: string;
      returnUrl?: string;
    };
    if (!businessId) {
      throw new HttpsError('invalid-argument', 'businessId is required.');
    }
    await assertBusinessOwner(businessId, request.auth.uid);

    const subSnap = await getAdminDb().collection('subscriptions').doc(businessId).get();
    const sub = subSnap.exists ? (subSnap.data() as SubscriptionRecord) : null;
    if (!sub || sub.provider !== 'stripe' || !sub.providerCustomerId) {
      throw new HttpsError('failed-precondition', 'No active Stripe customer found for this business.');
    }

    const url = await createStripeCustomerPortalSession(
      sub.providerCustomerId,
      returnUrl ?? 'https://fieldpro.app/subscription',
      STRIPE_SECRET_KEY.value(),
    );
    return { url };
  },
);

export const cancelActiveSubscription = onCall(
  { region: 'us-east1', secrets: [RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, STRIPE_SECRET_KEY] },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }
    const { businessId } = (request.data ?? {}) as { businessId?: string };
    if (!businessId) throw new HttpsError('invalid-argument', 'businessId is required.');

    await assertBusinessOwner(businessId, request.auth.uid);
    const subSnap = await getAdminDb().collection('subscriptions').doc(businessId).get();
    if (!subSnap.exists) {
      throw new HttpsError('not-found', 'Subscription record not found.');
    }
    const sub = subSnap.data() as SubscriptionRecord;

    if (sub.provider === 'google_play') {
      return {
        managedExternally: true,
        manageUrl: 'https://play.google.com/store/account/subscriptions',
      };
    }
    if (!sub.providerSubscriptionId) {
      throw new HttpsError('failed-precondition', 'No active paid subscription to cancel.');
    }

    if (sub.provider === 'razorpay') {
      await cancelRazorpaySubscription(sub.providerSubscriptionId, true, {
        keyId: RAZORPAY_KEY_ID.value(),
        keySecret: RAZORPAY_KEY_SECRET.value(),
      });
    } else if (sub.provider === 'stripe') {
      await cancelStripeSubscription(sub.providerSubscriptionId, true, STRIPE_SECRET_KEY.value());
    }

    await applySubscriptionEventAtomically({
      provider: sub.provider === 'none' ? 'stripe' : sub.provider,
      providerEventId: `owner_cancel_${businessId}_${Date.now()}`,
      eventType: 'owner.cancel_requested',
      action: 'canceled',
      businessId,
      planId: 'pro',
      billingInterval: sub.billingInterval,
      country: sub.country,
      currency: sub.currency,
      amountMinor: 0,
      status: 'canceled',
      cancelAtPeriodEnd: true,
      signatureVerified: true,
      payloadSummary: { requestedByUid: request.auth.uid },
    });

    return { managedExternally: false, cancelAtPeriodEnd: true };
  },
);

export const verifyGooglePlaySubscription = onCall(
  { region: 'us-east1', secrets: [GOOGLE_PLAY_ACCESS_TOKEN] },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }
    const { businessId, purchaseToken } = (request.data ?? {}) as {
      businessId?: string;
      purchaseToken?: string;
    };
    if (!businessId || !purchaseToken) {
      throw new HttpsError('invalid-argument', 'businessId and purchaseToken are required.');
    }

    await assertBusinessOwner(businessId, request.auth.uid);
    const apiResponse = await fetchGooglePlaySubscriptionV2(
      purchaseToken,
      GOOGLE_PLAY_ACCESS_TOKEN.value(),
    );

    const normalized = normalizeGooglePlaySubscriptionV2({
      purchaseToken,
      providerEventId: `verify_${purchaseToken.slice(-24)}_${apiResponse.subscriptionState ?? 'unknown'}`,
      apiResponse,
      fallbackBusinessId: businessId,
    });
    if (!normalized) {
      throw new HttpsError('failed-precondition', 'Unable to verify Google Play subscription state.');
    }
    return applySubscriptionEventAtomically(normalized);
  },
);

// ---- Authoritative Payment Webhooks & RTDN ----

export const razorpayWebhook = onRequest(
  { region: 'us-east1', secrets: [RAZORPAY_WEBHOOK_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const eventId = String(req.headers['x-razorpay-event-id'] ?? `rzp_${Date.now()}`);
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));

    if (!verifyRazorpayWebhookSignature(rawBody, signature, RAZORPAY_WEBHOOK_SECRET.value())) {
      res.status(401).json({ error: 'Invalid Razorpay webhook signature' });
      return;
    }

    const normalized = normalizeRazorpayWebhookEvent(eventId, req.body as Record<string, unknown>);
    if (!normalized) {
      res.status(200).json({ status: 'ignored' });
      return;
    }

    const result = await applySubscriptionEventAtomically(normalized);
    res.status(200).json(result);
  },
);

export const stripeWebhook = onRequest(
  { region: 'us-east1', secrets: [STRIPE_WEBHOOK_SECRET] },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }
    const signature = String(req.headers['stripe-signature'] ?? '');
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));

    if (
      !verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: signature,
        webhookSecret: STRIPE_WEBHOOK_SECRET.value(),
      })
    ) {
      res.status(401).json({ error: 'Invalid Stripe webhook signature' });
      return;
    }

    const normalized = normalizeStripeWebhookEvent(req.body as Record<string, unknown>);
    if (!normalized) {
      res.status(200).json({ status: 'ignored' });
      return;
    }

    const result = await applySubscriptionEventAtomically(normalized);
    res.status(200).json(result);
  },
);

export const googlePlayRtdnHandler = onMessagePublished(
  {
    region: 'us-east1',
    topic: 'fieldpro-play-rtdn',
    secrets: [GOOGLE_PLAY_ACCESS_TOKEN],
  },
  async (event) => {
    const base64Data = event.data.message.data;
    if (!base64Data) return;

    const rtdn = decodeGooglePlayRtdnMessage(base64Data);
    const subNote = rtdn.subscriptionNotification;
    if (!subNote?.purchaseToken) return;

    const apiResponse = await fetchGooglePlaySubscriptionV2(
      subNote.purchaseToken,
      GOOGLE_PLAY_ACCESS_TOKEN.value(),
    );
    const normalized = normalizeGooglePlaySubscriptionV2({
      purchaseToken: subNote.purchaseToken,
      providerEventId: `${event.data.message.messageId}_${subNote.notificationType}`,
      notificationType: subNote.notificationType,
      apiResponse,
    });
    if (normalized) {
      await applySubscriptionEventAtomically(normalized);
    }
  },
);

// ---- Firestore Triggers & Scheduled Jobs ----

export const onServiceJobWritten = onDocumentWritten(
  {
    region: 'us-east1',
    database: DEFAULT_DATABASE_ID,
    document: 'jobs/{jobId}',
  },
  async (event) => {
    const before = (event.data?.before.data() as ServiceJob | undefined) ?? null;
    const after = (event.data?.after.data() as ServiceJob | undefined) ?? null;
    if (!after) return;

    const db = getAdminDb();
    const bizSnap = await db.collection('businesses').doc(after.businessId).get();
    const ownerUid = (bizSnap.data()?.ownerUid as string | undefined) ?? after.createdByUid;

    const intents = detectJobNotificationIntents({
      before,
      after,
      businessOwnerUid: ownerUid,
    });

    for (const intent of intents) {
      const pushRes = await dispatchPushToUser({
        uid: intent.recipientUid,
        title: intent.title,
        body: intent.body,
        deepLink: intent.deepLink,
        channelId: intent.androidChannelId,
      });

      const ntf = buildNotificationDoc({
        businessId: after.businessId,
        recipientUid: intent.recipientUid,
        category: 'job',
        title: intent.title,
        body: intent.body,
        deepLink: intent.deepLink,
        pushDispatched: pushRes.sentCount > 0,
      });

      await db.collection('notifications').doc(ntf.notificationId).set(ntf);
    }
  },
);

export const dispatchDueReminders = onSchedule(
  { region: 'us-east1', schedule: 'every 15 minutes' },
  async () => {
    await dispatchDueRemindersNow(new Date());
  },
);

export const sweepOverdueInvoices = onSchedule(
  { region: 'us-east1', schedule: '0 6 * * *', timeZone: 'UTC' },
  async () => {
    await sweepOverdueInvoicesNow(new Date());
  },
);

export const rolloverMonthlyQuotas = onSchedule(
  { region: 'us-east1', schedule: '5 0 1 * *', timeZone: 'UTC' },
  async () => {
    await rolloverMonthlyUsageCounters(new Date());
  },
);

export const expireGracePeriods = onSchedule(
  { region: 'us-east1', schedule: 'every 60 minutes' },
  async () => {
    await expireGracePeriodSubscriptions(new Date());
  },
);

// ---- AI Customer Support & Marketing Automation (Phase 7) ----

export const askSupportAssistant = onCall(
  { region: 'us-east1', secrets: [GEMINI_API_KEY] },
  async (request) => {
    if (!request.auth || request.auth.token.email_verified !== true) {
      throw new HttpsError('unauthenticated', 'Verified account required.');
    }

    const { businessId, conversationId, subject, message } = (request.data ?? {}) as {
      businessId?: string;
      conversationId?: string | null;
      subject?: string;
      message?: string;
    };
    if (!businessId || !message || message.trim().length < 2) {
      throw new HttpsError('invalid-argument', 'businessId and message are required.');
    }

    const db = getAdminDb();
    const memSnap = await db.collection('memberships').doc(`${businessId}_${request.auth.uid}`).get();
    if (!memSnap.exists || memSnap.data()?.status !== 'active') {
      throw new HttpsError('permission-denied', 'Active business membership required.');
    }
    const bizSnap = await db.collection('businesses').doc(businessId).get();
    if (!bizSnap.exists) {
      throw new HttpsError('not-found', 'Business not found.');
    }
    const biz = bizSnap.data() as Business;
    const role = String(memSnap.data()?.role ?? 'technician');

    try {
      return await processSupportAssistantTurn({
        businessId,
        userUid: request.auth.uid,
        conversationId,
        subject,
        message: message.trim(),
        planId: biz.entitlements.planId,
        country: biz.country,
        role,
        geminiApiKey: GEMINI_API_KEY.value(),
      });
    } catch (err) {
      throw new HttpsError('internal', err instanceof Error ? err.message : 'AI support failed');
    }
  },
);

export const unsubscribeMarketingEmail = onRequest(
  { region: 'us-east1', secrets: [UNSUBSCRIBE_SECRET] },
  async (req, res) => {
    const token = String(req.query.token ?? req.body?.token ?? '');
    const uid = verifyUnsubscribeToken(token, UNSUBSCRIBE_SECRET.value());
    if (!uid) {
      res.status(400).send('Invalid or expired unsubscribe token.');
      return;
    }

    const nowIso = new Date().toISOString();
    await getAdminDb().collection('users').doc(uid).update({
      'marketingConsent.emailOptIn': false,
      'marketingConsent.updatedAt': nowIso,
      updatedAt: nowIso,
    });
    res.status(200).send('You have been unsubscribed from FieldPro marketing emails.');
  },
);

// ---- Platform Owner Admin Dashboard & Analytics (Phase 8) ----

function requireSuperAdmin(request: {
  auth?: { uid?: string; token?: { email?: string; email_verified?: boolean; super_admin?: boolean } };
}): { uid: string; email: string } {
  try {
    return assertSuperAdminAuth(request.auth);
  } catch (err) {
    throw new HttpsError(
      'permission-denied',
      err instanceof Error ? err.message : 'Super Admin access required.',
    );
  }
}

export const getAdminDashboardSnapshot = onCall({ region: 'us-east1' }, async (request) => {
  requireSuperAdmin(request);
  return rollupPlatformMetricsSnapshot(true);
});

export const adminUpdatePlanConfig = onCall({ region: 'us-east1' }, async (request) => {
  const admin = requireSuperAdmin(request);
  const { free, pro } = (request.data ?? {}) as {
    free?: Parameters<typeof updatePlatformPlansConfig>[0]['free'];
    pro?: Parameters<typeof updatePlatformPlansConfig>[0]['pro'];
  };
  if (!free || !pro) {
    throw new HttpsError('invalid-argument', 'Both free and pro plan definitions are required.');
  }
  try {
    return await updatePlatformPlansConfig({ actorUid: admin.uid, free, pro });
  } catch (err) {
    throw new HttpsError('invalid-argument', err instanceof Error ? err.message : 'Invalid plans');
  }
});

export const adminUpdateFeatureFlags = onCall({ region: 'us-east1' }, async (request) => {
  const admin = requireSuperAdmin(request);
  const { aiSupportEnabled, referralsEnabled, tamilBetaEnabled, maintenanceBanner } =
    (request.data ?? {}) as {
      aiSupportEnabled?: boolean;
      referralsEnabled?: boolean;
      tamilBetaEnabled?: boolean;
      maintenanceBanner?: string | null;
    };
  try {
    return await updatePlatformFeatureFlags({
      actorUid: admin.uid,
      aiSupportEnabled: Boolean(aiSupportEnabled),
      referralsEnabled: Boolean(referralsEnabled),
      tamilBetaEnabled: Boolean(tamilBetaEnabled),
      maintenanceBanner: maintenanceBanner ?? null,
    });
  } catch (err) {
    throw new HttpsError('invalid-argument', err instanceof Error ? err.message : 'Invalid flags');
  }
});

export const adminRespondSupportTicket = onCall({ region: 'us-east1' }, async (request) => {
  const admin = requireSuperAdmin(request);
  const { conversationId, status, replyMessage } = (request.data ?? {}) as {
    conversationId?: string;
    status?: 'ai_active' | 'escalated_open' | 'in_review' | 'resolved' | 'closed';
    replyMessage?: string | null;
  };
  if (!conversationId || !status) {
    throw new HttpsError('invalid-argument', 'conversationId and status are required.');
  }
  try {
    return await updateSupportTicketAdmin({
      actorUid: admin.uid,
      conversationId,
      status,
      replyMessage,
    });
  } catch (err) {
    throw new HttpsError('internal', err instanceof Error ? err.message : 'Ticket update failed');
  }
});

export const adminBroadcastNotification = onCall({ region: 'us-east1' }, async (request) => {
  const admin = requireSuperAdmin(request);
  const { title, body, targetPlan, deepLink } = (request.data ?? {}) as {
    title?: string;
    body?: string;
    targetPlan?: 'all' | 'free' | 'pro';
    deepLink?: string;
  };
  if (!title || !body || (targetPlan !== 'all' && targetPlan !== 'free' && targetPlan !== 'pro')) {
    throw new HttpsError('invalid-argument', 'title, body, and valid targetPlan are required.');
  }
  try {
    return await broadcastSystemNotification({
      actorUid: admin.uid,
      title,
      body,
      targetPlan,
      deepLink,
    });
  } catch (err) {
    throw new HttpsError('invalid-argument', err instanceof Error ? err.message : 'Broadcast failed');
  }
});

export const rollupDailyPlatformMetrics = onSchedule(
  { region: 'us-east1', schedule: '0 2 * * *', timeZone: 'UTC' },
  async () => {
    await rollupPlatformMetricsSnapshot(true);
  },
);

// ---- DPDP / CCPA Compliance (Phase 9) ----

export const requestWorkspaceDeletion = onCall({ region: 'us-east1' }, async (request) => {
  if (!request.auth || request.auth.token.email_verified !== true) {
    throw new HttpsError('unauthenticated', 'Verified Business Owner account required.');
  }
  const { businessId, confirmationPhrase, reason } = (request.data ?? {}) as {
    businessId?: string;
    confirmationPhrase?: string;
    reason?: string;
  };
  if (!businessId || !confirmationPhrase) {
    throw new HttpsError('invalid-argument', 'businessId and confirmationPhrase are required.');
  }
  await assertBusinessOwner(businessId, request.auth.uid);
  try {
    return await initiateWorkspaceDeletion({
      businessId,
      ownerUid: request.auth.uid,
      confirmationPhrase,
      reason,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Deletion request failed';
    if (msg.startsWith('PERMISSION_DENIED')) {
      throw new HttpsError('permission-denied', msg);
    }
    throw new HttpsError('invalid-argument', msg);
  }
});
