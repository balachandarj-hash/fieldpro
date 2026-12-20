import { doc, getDoc, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  DEFAULT_PLAN_CONFIG,
  type Business,
  type Membership,
  type Technician,
} from '@fieldpro/shared-models';
import {
  defaultCurrencyForCountry,
  defaultTaxProfileForCountry,
} from '@fieldpro/business-rules';
import { onboardingPayloadSchema, type OnboardingPayload } from '@fieldpro/validation';
import { OperationType, getFirebaseDb, handleFirestoreError } from './firebase';

const DEFAULT_HVAC_CATEGORIES = [
  'Repair',
  'Installation',
  'Preventive Maintenance',
  'Gas Refill',
  'AMC Service',
];

function randomId(prefix: string): string {
  const arr = new Uint8Array(6);
  crypto.getRandomValues(arr);
  const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function generateReferralCode(businessName: string, businessId: string): string {
  const prefix = businessName
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 6)
    .padEnd(4, 'X');
  const suffix = businessId.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-4);
  return `FP-${prefix}${suffix}`;
}

function currentPeriodKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Atomically provisions a new Free-plan multi-tenant business workspace in Cloud Firestore.
 * Security rules strictly verify that client onboarding can only set Free entitlements,
 * bind a single owner technician, and never mutate immutable fields on an existing users/{uid} doc.
 */
export async function completeWorkspaceOnboarding(
  user: User,
  rawPayload: OnboardingPayload,
): Promise<{ businessId: string; membershipId: string }> {
  const parsed = onboardingPayloadSchema.parse(rawPayload);
  const db = getFirebaseDb();
  const now = new Date();
  const nowIso = now.toISOString();

  const businessId = randomId('biz');
  const technicianId = randomId('tech');
  const membershipId = `${businessId}_${user.uid}`;
  const currency = defaultCurrencyForCountry(parsed.country);
  const taxProfile = defaultTaxProfileForCountry(parsed.country);
  const verifiedAuthEmail = user.email ?? parsed.businessEmail;
  const displayName =
    user.displayName?.trim() || (verifiedAuthEmail ? verifiedAuthEmail.split('@')[0]! : 'Business Owner');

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
    ownerUid: user.uid,
    entitlements: {
      ...DEFAULT_PLAN_CONFIG.free.entitlements,
      status: 'active',
    },
    usage: {
      periodKey: currentPeriodKey(now),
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
    uid: user.uid,
    email: verifiedAuthEmail,
    displayName,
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
    uid: user.uid,
    name: displayName,
    phone: parsed.contactNumber,
    email: verifiedAuthEmail,
    skills: parsed.servicesOffered.slice(0, 8),
    availabilityStatus: 'available',
    activeJobsCount: 0,
    completedJobsCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    const userRef = doc(db, 'users', user.uid);
    const existingUserSnap = await getDoc(userRef);

    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId), business);
    batch.set(doc(db, 'memberships', membershipId), membership);
    batch.set(doc(db, 'technicians', technicianId), ownerTechnician);

    if (existingUserSnap.exists()) {
      // Preserve immutable uid, email, platformRole, createdAt, fcmTokens, and marketingConsent
      batch.update(userRef, {
        displayName,
        phone: user.phoneNumber ?? parsed.contactNumber,
        emailVerified: user.emailVerified,
        preferredLocale: parsed.country === 'IN' ? 'en-IN' : 'en-US',
        defaultBusinessId: businessId,
        onboardingCompleted: true,
        updatedAt: nowIso,
      });
    } else {
      batch.set(userRef, {
        uid: user.uid,
        email: verifiedAuthEmail,
        emailVerified: user.emailVerified,
        displayName,
        phone: user.phoneNumber ?? parsed.contactNumber,
        photoUrl: user.photoURL ?? null,
        preferredLocale: parsed.country === 'IN' ? 'en-IN' : 'en-US',
        defaultBusinessId: businessId,
        platformRole: 'user',
        fcmTokens: [],
        marketingConsent: {
          emailOptIn: true,
          updatedAt: nowIso,
        },
        onboardingCompleted: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    await batch.commit();
    return { businessId, membershipId };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}`);
  }
}
