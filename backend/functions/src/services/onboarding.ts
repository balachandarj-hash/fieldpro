import crypto from 'node:crypto';
import {
  DEFAULT_PLAN_CONFIG,
  type AuditLog,
  type Business,
  type Membership,
  type SubscriptionRecord,
  type Technician,
  type UserProfile,
} from '@fieldpro/shared-models';
import {
  defaultCurrencyForCountry,
  defaultTaxProfileForCountry,
} from '@fieldpro/business-rules';
import { onboardingPayloadSchema, type OnboardingPayload } from '@fieldpro/validation';
import { getAdminAuth, getAdminDb } from '../config.js';

export interface ProvisionedWorkspaceBundle {
  business: Business;
  membership: Membership;
  ownerTechnician: Technician;
  subscription: SubscriptionRecord;
  userUpdate: Partial<UserProfile>;
  auditLog: AuditLog;
}

const DEFAULT_HVAC_CATEGORIES = [
  'Repair',
  'Installation',
  'Preventive Maintenance',
  'Gas Refill',
  'AMC Service',
];

function generateReferralCode(businessName: string, businessId: string): string {
  const prefix = businessName
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6)
    .padEnd(4, 'X');
  const suffix = businessId.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
  return `FP-${prefix}${suffix}`;
}

export function currentPeriodKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Pure deterministic builder for initial tenant workspace documents.
 * Always enforces server-controlled Free plan entitlements on creation.
 */
export function buildOnboardingRecords(params: {
  uid: string;
  userEmail: string;
  displayName: string;
  rawPayload: unknown;
  businessId?: string;
  technicianId?: string;
  auditLogId?: string;
  now?: Date;
}): ProvisionedWorkspaceBundle {
  const parsed: OnboardingPayload = onboardingPayloadSchema.parse(params.rawPayload);
  const nowDate = params.now ?? new Date();
  const nowIso = nowDate.toISOString();

  const businessId = params.businessId ?? `biz_${crypto.randomBytes(8).toString('hex')}`;
  const technicianId = params.technicianId ?? `tech_${crypto.randomBytes(6).toString('hex')}`;
  const auditLogId = params.auditLogId ?? `aud_${crypto.randomBytes(8).toString('hex')}`;
  const membershipId = `${businessId}_${params.uid}`;

  const currency = defaultCurrencyForCountry(parsed.country);
  const taxProfile = defaultTaxProfileForCountry(parsed.country);
  const freeDefaults = DEFAULT_PLAN_CONFIG.free.entitlements;

  const business: Business = {
    businessId,
    name: parsed.businessName,
    category: parsed.category,
    country: parsed.country,
    currency,
    timezone: parsed.timezone,
    email: parsed.businessEmail,
    phone: parsed.contactNumber,
    address: {
      ...parsed.address,
      country: parsed.country,
    },
    servicesOffered: parsed.servicesOffered,
    defaultServiceCategories: DEFAULT_HVAC_CATEGORIES,
    taxSettings: {
      taxLabel: taxProfile.taxLabel,
      taxId: null,
      defaultTaxRateBps: taxProfile.defaultTaxRateBps,
    },
    documentSettings: {
      quotationPrefix: parsed.quotationPrefix,
      nextQuotationSeq: 1,
      invoicePrefix: parsed.invoicePrefix,
      nextInvoiceSeq: 1,
      paymentTermsDays: 7,
      footerNotes: null,
      logoStoragePath: null,
    },
    ownerUid: params.uid,
    entitlements: {
      ...freeDefaults,
      status: 'active',
    },
    usage: {
      periodKey: currentPeriodKey(nowDate),
      totalCustomers: 0,
      monthlyJobs: 0,
      monthlyQuotations: 0,
      monthlyInvoices: 0,
      activeTechnicians: 1,
    },
    referralCode: generateReferralCode(parsed.businessName, businessId),
    referredByCode: parsed.referredByCode ?? null,
    acquisitionSource: parsed.referredByCode ? 'referral' : 'direct',
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const membership: Membership = {
    membershipId,
    businessId,
    uid: params.uid,
    email: params.userEmail,
    displayName: params.displayName,
    role: 'business_owner',
    status: 'active',
    technicianId,
    invitedByUid: null,
    joinedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const ownerTechnician: Technician = {
    technicianId,
    businessId,
    uid: params.uid,
    name: params.displayName,
    phone: parsed.contactNumber,
    email: params.userEmail,
    skills: parsed.servicesOffered.slice(0, 8),
    availabilityStatus: 'available',
    activeJobsCount: 0,
    completedJobsCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const subscription: SubscriptionRecord = {
    businessId,
    planId: 'free',
    billingInterval: 'none',
    provider: 'none',
    providerCustomerId: null,
    providerSubscriptionId: null,
    providerProductId: null,
    country: parsed.country,
    currency,
    priceMinor: 0,
    status: 'active',
    currentPeriodStart: nowIso,
    currentPeriodEnd: null,
    trialEnd: null,
    gracePeriodEnd: null,
    cancelAtPeriodEnd: false,
    canceledAt: null,
    lastVerifiedAt: nowIso,
    updatedAt: nowIso,
  };

  const userUpdate: Partial<UserProfile> = {
    uid: params.uid,
    email: params.userEmail,
    displayName: params.displayName,
    defaultBusinessId: businessId,
    onboardingCompleted: true,
    preferredLocale: parsed.country === 'IN' ? 'en-IN' : 'en-US',
    updatedAt: nowIso,
  };

  const auditLog: AuditLog = {
    logId: auditLogId,
    businessId,
    actorUid: params.uid,
    actorRole: 'business_owner',
    action: 'business.created',
    resourceType: 'business',
    resourceId: businessId,
    metadata: {
      country: parsed.country,
      currency,
      category: parsed.category,
      planId: 'free',
    },
    ipHash: null,
    createdAt: nowIso,
  };

  return {
    business,
    membership,
    ownerTechnician,
    subscription,
    userUpdate,
    auditLog,
  };
}

/**
 * Atomically provisions a new multi-tenant business workspace in Cloud Firestore
 * and sets lightweight routing custom claims on Firebase Auth.
 */
export async function provisionBusinessWorkspace(params: {
  uid: string;
  userEmail: string;
  displayName: string;
  rawPayload: unknown;
}): Promise<ProvisionedWorkspaceBundle> {
  const bundle = buildOnboardingRecords(params);
  const db = getAdminDb();

  await db.runTransaction(async (tx) => {
    const userRef = db.collection('users').doc(params.uid);
    const userSnap = await tx.get(userRef);
    const existingDefaultBiz = userSnap.exists
      ? (userSnap.data()?.defaultBusinessId as string | null | undefined)
      : null;

    if (existingDefaultBiz && userSnap.data()?.onboardingCompleted === true) {
      throw new Error('User has already completed business onboarding.');
    }

    tx.set(db.collection('businesses').doc(bundle.business.businessId), bundle.business);
    tx.set(db.collection('memberships').doc(bundle.membership.membershipId), bundle.membership);
    tx.set(db.collection('technicians').doc(bundle.ownerTechnician.technicianId), bundle.ownerTechnician);
    tx.set(db.collection('subscriptions').doc(bundle.subscription.businessId), bundle.subscription);
    tx.set(db.collection('audit_logs').doc(bundle.auditLog.logId), bundle.auditLog);
    tx.set(
      userRef,
      {
        ...bundle.userUpdate,
        emailVerified: true,
        platformRole: userSnap.exists ? (userSnap.data()?.platformRole ?? 'user') : 'user',
        fcmTokens: userSnap.exists ? (userSnap.data()?.fcmTokens ?? []) : [],
        marketingConsent: userSnap.exists
          ? userSnap.data()?.marketingConsent
          : { emailOptIn: true, updatedAt: bundle.business.createdAt },
        createdAt: userSnap.exists ? userSnap.data()?.createdAt : bundle.business.createdAt,
      },
      { merge: true },
    );
  });

  const auth = getAdminAuth();
  const userRecord = await auth.getUser(params.uid);
  const existingClaims = userRecord.customClaims ?? {};
  await auth.setCustomUserClaims(params.uid, {
    ...existingClaims,
    platformRole: existingClaims.platformRole ?? 'user',
    activeBusinessId: bundle.business.businessId,
  });

  return bundle;
}
