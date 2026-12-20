import { doc, runTransaction, writeBatch } from 'firebase/firestore';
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
 * Writes the 3 cross-referenced tenant records (business + owner membership + owner technician)
 * in one atomic batch (staying well within Firestore's per-request security-rule expression cap),
 * then binds `users/{uid}.defaultBusinessId` in a dedicated transaction.
 */
export async function completeWorkspaceOnboarding(
  user: User,
  rawPayload: OnboardingPayload,
): Promise<{ businessId: string; membershipId: string }> {
  const parsed = onboardingPayloadSchema.parse(rawPayload);
  const db = getFirebaseDb();
  const now = new Date();
  const nowIso = now.toISOString();

  const tokenResult = await user.getIdTokenResult();
  const verifiedAuthEmail =
    typeof tokenResult.claims.email === 'string' && tokenResult.claims.email.length > 0
      ? tokenResult.claims.email
      : (user.email ?? parsed.businessEmail);
  const tokenEmailVerified = tokenResult.claims.email_verified === true;

  const businessId = randomId('biz');
  const technicianId = randomId('tech');
  const membershipId = `${businessId}_${user.uid}`;
  const currency = defaultCurrencyForCountry(parsed.country);
  const taxProfile = defaultTaxProfileForCountry(parsed.country);
  const displayName = (
    user.displayName?.trim() ||
    (verifiedAuthEmail ? verifiedAuthEmail.split('@')[0]! : 'Business Owner')
  ).slice(0, 120);
  const uniqueServices = Array.from(new Set(parsed.servicesOffered.map((s) => s.trim()).filter(Boolean))).slice(
    0,
    8,
  );
  const cleanPhone = (user.phoneNumber ?? parsed.contactNumber).slice(0, 24);

  const business: Business = {
    businessId,
    name: parsed.businessName,
    category: parsed.category,
    country: parsed.country,
    currency,
    timezone: parsed.timezone,
    email: parsed.businessEmail,
    phone: parsed.contactNumber.slice(0, 24),
    address: {
      line1: parsed.address.line1,
      ...(parsed.address.line2 ? { line2: parsed.address.line2 } : {}),
      city: parsed.address.city,
      state: parsed.address.state,
      postalCode: parsed.address.postalCode,
      country: parsed.country,
    },
    servicesOffered: uniqueServices,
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
    phone: parsed.contactNumber.slice(0, 24),
    email: verifiedAuthEmail,
    skills: uniqueServices,
    availabilityStatus: 'available',
    activeJobsCount: 0,
    completedJobsCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Step 1: Atomic 3-document tenant provisioning batch
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId), business);
    batch.set(doc(db, 'memberships', membershipId), membership);
    batch.set(doc(db, 'technicians', technicianId), ownerTechnician);
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `businesses/${businessId}`);
  }

  // Step 2: Bind defaultBusinessId on users/{uid} in a dedicated atomic transaction
  const userRef = doc(db, 'users', user.uid);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (snap.exists()) {
        tx.update(userRef, {
          displayName,
          phone: cleanPhone,
          emailVerified: tokenEmailVerified,
          preferredLocale: parsed.country === 'IN' ? 'en-IN' : 'en-US',
          defaultBusinessId: businessId,
          onboardingCompleted: true,
          updatedAt: nowIso,
        });
      } else {
        tx.set(userRef, {
          uid: user.uid,
          email: verifiedAuthEmail,
          emailVerified: tokenEmailVerified,
          displayName,
          phone: cleanPhone,
          photoUrl: user.photoURL ? user.photoURL.slice(0, 2048) : null,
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
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }

  return { businessId, membershipId };
}
