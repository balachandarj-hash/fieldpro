'use client';

import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import type { User } from 'firebase/auth';
import {
  DEFAULT_PLAN_CONFIG,
  type AuditLog,
  type Business,
  type BusinessRole,
  type BusinessStatus,
  type Membership,
  type MembershipStatus,
  type PlanDefinition,
  type PlanTier,
  type SubscriptionEvent,
  type SubscriptionRecord,
  type SupportStatus,
  type UserProfile,
} from '@fieldpro/shared-models';
import {
  OperationType,
  getFirebaseApp,
  getFirebaseDb,
  handleFirestoreError,
} from './firebase';
import type { SupportThreadMeta } from './support-service';

export const SUPER_ADMIN_EMAIL = 'ecopower2026@gmail.com';
const INR_PER_USD = 84;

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
  updatedAt: '',
};

export interface LivePlatformKpis {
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
    IN: { businesses: number; proBusinesses: number; mrrMinor: number; collected30dMinor: number };
    US: { businesses: number; proBusinesses: number; mrrMinor: number; collected30dMinor: number };
  };
  paymentFailures30d: number;
  cancellations30d: number;
  retentionRatePct: number;
  acquisitionSources: Array<{ source: string; count: number }>;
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
    webhookFailureRatePct: number;
    activeGracePeriods: number;
    unresolvedCriticalTickets: number;
  };
}

export function isSuperAdminUser(
  user: User | null | undefined,
  profile: UserProfile | null | undefined,
): boolean {
  if (!user || !user.emailVerified) return false;
  if (profile?.platformRole === 'super_admin') return true;
  return (user.email ?? '').toLowerCase() === SUPER_ADMIN_EMAIL;
}

export function computeLivePlatformKpis(params: {
  businesses: Business[];
  users: UserProfile[];
  subscriptions: SubscriptionRecord[];
  events: SubscriptionEvent[];
  tickets: SupportThreadMeta[];
  plans: Record<PlanTier, PlanDefinition>;
}): LivePlatformKpis {
  const thirtyDaysAgoMs = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const activeBusinesses = params.businesses.filter((b) => b.status === 'active').length;
  const suspendedBusinesses = params.businesses.filter((b) => b.status === 'suspended').length;
  const activeUsers = params.users.filter((u) => u.emailVerified).length;

  const bizMap = new Map(params.businesses.map((b) => [b.businessId, b]));

  let freeSubscriptions = 0;
  let proSubscriptions = 0;
  let trialingSubscriptions = 0;
  let gracePeriodSubscriptions = 0;
  let mrrInrMinor = 0;
  let mrrUsdMinor = 0;
  let proIn = 0;
  let proUs = 0;

  for (const sub of params.subscriptions) {
    const isPayingPro =
      sub.planId === 'pro' && (sub.status === 'active' || sub.status === 'grace_period');
    const isTrialPro = sub.planId === 'pro' && sub.status === 'trialing';
    if (sub.status === 'trialing') trialingSubscriptions += 1;
    if (sub.status === 'grace_period') gracePeriodSubscriptions += 1;

    if (isPayingPro || isTrialPro) {
      proSubscriptions += 1;
      const country = sub.country ?? bizMap.get(sub.businessId)?.country ?? 'IN';
      if (country === 'IN') proIn += 1;
      else proUs += 1;
      if (isPayingPro) {
        const regional = params.plans.pro.pricing[country];
        const monthly =
          sub.billingInterval === 'annual'
            ? Math.round(regional.annualMinor / 12)
            : regional.monthlyMinor;
        if (country === 'IN') mrrInrMinor += monthly;
        else mrrUsdMinor += monthly;
      }
    } else {
      freeSubscriptions += 1;
    }
  }
  freeSubscriptions += Math.max(0, params.businesses.length - params.subscriptions.length);

  let paymentFailures30d = 0;
  let cancellations30d = 0;
  let processedEvents30d = 0;
  let failedProcessing30d = 0;
  let collectedIn30d = 0;
  let collectedUs30d = 0;

  for (const ev of params.events) {
    const ts = Date.parse(ev.processedAt);
    if (Number.isNaN(ts) || ts < thirtyDaysAgoMs) continue;
    processedEvents30d += 1;
    if (ev.status === 'failed') failedProcessing30d += 1;
    if (ev.eventType === 'payment_failed') paymentFailures30d += 1;
    if (ev.eventType === 'subscription_canceled' || ev.eventType === 'subscription_expired') {
      cancellations30d += 1;
    }
    if (
      (ev.eventType === 'payment_succeeded' ||
        ev.eventType === 'subscription_activated' ||
        ev.eventType === 'subscription_renewed') &&
      ev.amountMinor > 0
    ) {
      if (ev.currency === 'INR') collectedIn30d += ev.amountMinor;
      else collectedUs30d += ev.amountMinor;
    }
  }

  const retentionDenom = proSubscriptions + cancellations30d;
  const retentionRatePct =
    retentionDenom === 0 ? 100 : Math.round((proSubscriptions / retentionDenom) * 1000) / 10;

  const sourceCounts = new Map<string, number>();
  const productUsage = {
    totalCustomers: 0,
    monthlyJobs: 0,
    monthlyQuotations: 0,
    monthlyInvoices: 0,
    activeTechnicians: 0,
  };
  let bizIn = 0;
  let bizUs = 0;

  for (const b of params.businesses) {
    if (b.country === 'IN') bizIn += 1;
    else bizUs += 1;
    const src = b.acquisitionSource || 'direct';
    sourceCounts.set(src, (sourceCounts.get(src) ?? 0) + 1);
    productUsage.totalCustomers += b.usage?.totalCustomers ?? 0;
    productUsage.monthlyJobs += b.usage?.monthlyJobs ?? 0;
    productUsage.monthlyQuotations += b.usage?.monthlyQuotations ?? 0;
    productUsage.monthlyInvoices += b.usage?.monthlyInvoices ?? 0;
    productUsage.activeTechnicians += b.usage?.activeTechnicians ?? 0;
  }

  let aiActive = 0;
  let escalatedOpen = 0;
  let inReview = 0;
  let resolvedOrClosed = 0;
  let criticalOpen = 0;
  for (const t of params.tickets) {
    if (t.status === 'ai_active') aiActive += 1;
    else if (t.status === 'escalated_open') escalatedOpen += 1;
    else if (t.status === 'in_review') inReview += 1;
    else resolvedOrClosed += 1;
    if (t.priority === 'critical' && (t.status === 'escalated_open' || t.status === 'in_review')) {
      criticalOpen += 1;
    }
  }

  const webhookFailureRatePct =
    processedEvents30d === 0
      ? 0
      : Math.round((failedProcessing30d / processedEvents30d) * 1000) / 10;

  return {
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
    normalizedTotalMrrUsdMinor: mrrUsdMinor + Math.round(mrrInrMinor / INR_PER_USD),
    revenueByCountry: {
      IN: {
        businesses: bizIn,
        proBusinesses: proIn,
        mrrMinor: mrrInrMinor,
        collected30dMinor: collectedIn30d,
      },
      US: {
        businesses: bizUs,
        proBusinesses: proUs,
        mrrMinor: mrrUsdMinor,
        collected30dMinor: collectedUs30d,
      },
    },
    paymentFailures30d,
    cancellations30d,
    retentionRatePct,
    acquisitionSources: Array.from(sourceCounts.entries())
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    productUsage,
    supportMetrics: {
      totalTickets: params.tickets.length,
      aiActive,
      escalatedOpen,
      inReview,
      resolvedOrClosed,
      criticalOpen,
    },
    systemHealth: {
      status: webhookFailureRatePct > 5 || criticalOpen > 0 ? 'degraded' : 'healthy',
      webhookFailureRatePct,
      activeGracePeriods: gracePeriodSubscriptions,
      unresolvedCriticalTickets: criticalOpen,
    },
  };
}

// ---- Real-Time Super Admin Listeners (Enforced by firestore.rules `isAdmin()`) ----

export function subscribeAllBusinesses(
  onData: (rows: Business[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'businesses'), limit(500)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as Business)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ),
    (err) => onError?.(err),
  );
}

export function subscribeAllUsers(
  onData: (rows: UserProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'users'), limit(1000)),
    (snap) => onData(snap.docs.map((d) => d.data() as UserProfile)),
    (err) => onError?.(err),
  );
}

export function subscribeAllSubscriptions(
  onData: (rows: SubscriptionRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'subscriptions'), limit(500)),
    (snap) => onData(snap.docs.map((d) => d.data() as SubscriptionRecord)),
    (err) => onError?.(err),
  );
}

export function subscribeRecentSubscriptionEvents(
  onData: (rows: SubscriptionEvent[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'subscription_events'), limit(250)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as SubscriptionEvent)
          .sort((a, b) => b.processedAt.localeCompare(a.processedAt)),
      ),
    (err) => onError?.(err),
  );
}

export function subscribeAllSupportTickets(
  onData: (rows: SupportThreadMeta[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'support_conversations'), limit(250)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as SupportThreadMeta)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
      ),
    (err) => onError?.(err),
  );
}

export function subscribeRecentAuditLogs(
  onData: (rows: AuditLog[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'audit_logs'), limit(200)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as AuditLog)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      ),
    (err) => onError?.(err),
  );
}

export function subscribePlatformPlansConfig(
  onData: (plans: Record<PlanTier, PlanDefinition>, updatedAt: string | null) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'platform_config', 'plans'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_PLAN_CONFIG, null);
        return;
      }
      const data = snap.data() as {
        free?: PlanDefinition;
        pro?: PlanDefinition;
        updatedAt?: string;
      };
      onData(
        {
          free: data.free ?? DEFAULT_PLAN_CONFIG.free,
          pro: data.pro ?? DEFAULT_PLAN_CONFIG.pro,
        },
        data.updatedAt ?? null,
      );
    },
    () => onData(DEFAULT_PLAN_CONFIG, null),
  );
}

export function subscribePlatformFeatureFlags(
  onData: (flags: PlatformFeatureFlags) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'platform_config', 'feature_flags'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_FEATURE_FLAGS);
        return;
      }
      onData({ ...DEFAULT_FEATURE_FLAGS, ...(snap.data() as Partial<PlatformFeatureFlags>) });
    },
    () => onData(DEFAULT_FEATURE_FLAGS),
  );
}

// ---- Privileged Admin Mutations ----

export async function savePlanConfigAdmin(params: {
  free: PlanDefinition;
  pro: PlanDefinition;
}): Promise<{ mode: 'cloud_function' | 'firestore_direct'; updatedAt: string }> {
  try {
    const fn = httpsCallable<
      { free: PlanDefinition; pro: PlanDefinition },
      { updatedAt: string }
    >(getFunctions(getFirebaseApp(), 'us-east1'), 'adminUpdatePlanConfig');
    const res = await fn(params);
    return { mode: 'cloud_function', updatedAt: res.data.updatedAt };
  } catch {
    // Fallback to direct Firestore write (permitted for verified Super Admin by firestore.rules)
    const nowIso = new Date().toISOString();
    const db = getFirebaseDb();
    try {
      await setDoc(doc(db, 'platform_config', 'plans'), {
        free: params.free,
        pro: params.pro,
        updatedAt: nowIso,
      });
      return { mode: 'firestore_direct', updatedAt: nowIso };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'platform_config/plans');
      throw err;
    }
  }
}

export async function saveFeatureFlagsAdmin(params: {
  aiSupportEnabled: boolean;
  referralsEnabled: boolean;
  tamilBetaEnabled: boolean;
  maintenanceBanner: string | null;
}): Promise<{ mode: 'cloud_function' | 'firestore_direct'; updatedAt: string }> {
  try {
    const fn = httpsCallable<typeof params, PlatformFeatureFlags>(
      getFunctions(getFirebaseApp(), 'us-east1'),
      'adminUpdateFeatureFlags',
    );
    const res = await fn(params);
    return { mode: 'cloud_function', updatedAt: res.data.updatedAt };
  } catch {
    const nowIso = new Date().toISOString();
    const db = getFirebaseDb();
    try {
      await setDoc(doc(db, 'platform_config', 'feature_flags'), {
        aiSupportEnabled: params.aiSupportEnabled,
        referralsEnabled: params.referralsEnabled,
        tamilBetaEnabled: params.tamilBetaEnabled,
        maintenanceBanner: params.maintenanceBanner?.trim() || null,
        updatedAt: nowIso,
      });
      return { mode: 'firestore_direct', updatedAt: nowIso };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'platform_config/feature_flags');
      throw err;
    }
  }
}

export async function respondSupportTicketAdmin(params: {
  actorUid: string;
  conversationId: string;
  status: SupportStatus;
  replyMessage?: string;
}): Promise<{ mode: 'cloud_function' | 'firestore_direct' }> {
  try {
    const fn = httpsCallable<
      { conversationId: string; status: SupportStatus; replyMessage?: string },
      { updatedAt: string }
    >(getFunctions(getFirebaseApp(), 'us-east1'), 'adminRespondSupportTicket');
    await fn({
      conversationId: params.conversationId,
      status: params.status,
      replyMessage: params.replyMessage,
    });
    return { mode: 'cloud_function' };
  } catch {
    const nowIso = new Date().toISOString();
    const db = getFirebaseDb();
    try {
      await updateDoc(doc(db, 'support_conversations', params.conversationId), {
        status: params.status,
        assignedAdminUid: params.actorUid,
        updatedAt: nowIso,
      });
      const trimmed = params.replyMessage?.trim();
      if (trimmed) {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        const msgId = `msg_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
        await setDoc(doc(db, 'support_conversations', params.conversationId, 'messages', msgId), {
          messageId: msgId,
          authorUid: params.actorUid,
          sender: 'support_agent',
          content: trimmed.slice(0, 4000),
          citations: [],
          createdAt: nowIso,
        });
      }
      return { mode: 'firestore_direct' };
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `support_conversations/${params.conversationId}`,
      );
      throw err;
    }
  }
}

export async function broadcastSystemNoticeAdmin(params: {
  title: string;
  body: string;
  targetPlan: 'all' | 'free' | 'pro';
  deepLink?: string;
}): Promise<{ deliveredCount: number; pushedCount: number }> {
  const fn = httpsCallable<typeof params, { deliveredCount: number; pushedCount: number }>(
    getFunctions(getFirebaseApp(), 'us-east1'),
    'adminBroadcastNotification',
  );
  const res = await fn(params);
  return res.data;
}

export function subscribeAllMemberships(
  onData: (rows: Membership[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    query(collection(db, 'memberships'), limit(1000)),
    (snap) =>
      onData(
        snap.docs
          .map((d) => d.data() as Membership)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
      ),
    (err) => onError?.(err),
  );
}

export async function updateCompanyStatusAdmin(
  businessId: string,
  status: Extract<BusinessStatus, 'active' | 'suspended'>,
): Promise<void> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'businesses', businessId), {
      status,
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}`);
    throw err;
  }
}

export async function setCompanyPlanAdmin(params: {
  business: Business;
  nextPlan: PlanTier;
  plans: Record<PlanTier, PlanDefinition>;
}): Promise<void> {
  const db = getFirebaseDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const periodEndIso = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const { business, nextPlan, plans } = params;
  const def = plans[nextPlan] ?? DEFAULT_PLAN_CONFIG[nextPlan];
  const regionalPrice = def.pricing[business.country] ?? DEFAULT_PLAN_CONFIG[nextPlan].pricing.US;

  const nextEntitlements = {
    planId: nextPlan,
    status: 'active' as const,
    maxCustomers: def.entitlements.maxCustomers,
    maxMonthlyJobs: def.entitlements.maxMonthlyJobs,
    maxMonthlyQuotations: def.entitlements.maxMonthlyQuotations,
    maxMonthlyInvoices: def.entitlements.maxMonthlyInvoices,
    maxTechnicians:
      nextPlan === 'pro' ? Math.max(999_999, def.entitlements.maxTechnicians) : 1,
    customBranding: def.entitlements.customBranding,
    advancedReminders: def.entitlements.advancedReminders,
    detailedReports: def.entitlements.detailedReports,
    extendedBackup: def.entitlements.extendedBackup,
  };

  try {
    await updateDoc(doc(db, 'businesses', business.businessId), {
      entitlements: nextEntitlements,
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `businesses/${business.businessId}`);
    throw err;
  }

  const subRecord: SubscriptionRecord = {
    businessId: business.businessId,
    planId: nextPlan,
    billingInterval: nextPlan === 'pro' ? 'monthly' : 'none',
    provider: 'none',
    providerCustomerId: null,
    providerSubscriptionId: null,
    providerProductId: null,
    country: business.country,
    currency: business.currency,
    priceMinor: nextPlan === 'pro' ? regionalPrice.monthlyMinor : 0,
    status: 'active',
    currentPeriodStart: nowIso,
    currentPeriodEnd: nextPlan === 'pro' ? periodEndIso : null,
    trialEnd: null,
    gracePeriodEnd: null,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    lastVerifiedAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(db, 'subscriptions', business.businessId), subRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `subscriptions/${business.businessId}`);
    throw err;
  }
}

export async function updateCompanyStaffRoleAdmin(
  membershipId: string,
  updates: {
    role?: Exclude<BusinessRole, 'business_owner'>;
    status?: MembershipStatus;
  },
): Promise<void> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'memberships', membershipId), {
      ...(updates.role ? { role: updates.role } : {}),
      ...(updates.status ? { status: updates.status } : {}),
      updatedAt: nowIso,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memberships/${membershipId}`);
    throw err;
  }
}

