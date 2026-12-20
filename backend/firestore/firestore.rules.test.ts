import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, writeBatch } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

/**
 * Automated cross-tenant and RBAC security test suite for FieldPro firestore.rules.
 * Runs against the Firestore Emulator (127.0.0.1:8080) in local dev and CI.
 */
describe('FieldPro Multi-Tenant Firestore Security Rules', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const rules = fs.readFileSync(path.resolve(process.cwd(), 'firestore.rules'), 'utf8');
    testEnv = await initializeTestEnvironment({
      projectId: 'fieldpro-rules-test',
      firestore: {
        rules,
        host: '127.0.0.1',
        port: 8080,
      },
    });
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const now = '2026-12-20T10:00:00.000Z';

      // Seed Business A (ownerA + techA) and Business B (ownerB)
      await setDoc(doc(db, 'businesses', 'biz_a'), {
        businessId: 'biz_a',
        name: 'CoolAir Chennai',
        category: 'hvac',
        country: 'IN',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        email: 'owner@coolair.in',
        phone: '+919840012345',
        address: { line1: '14 Anna Nagar', city: 'Chennai', state: 'TN', postalCode: '600102', country: 'IN' },
        servicesOffered: ['AC Repair'],
        defaultServiceCategories: ['Repair'],
        taxSettings: { taxLabel: 'GST', taxId: null, defaultTaxRateBps: 1800 },
        documentSettings: { quotationPrefix: 'QT', nextQuotationSeq: 1, invoicePrefix: 'INV', nextInvoiceSeq: 1, paymentTermsDays: 7, footerNotes: null, logoStoragePath: null },
        ownerUid: 'owner_a',
        entitlements: {
          planId: 'free', status: 'active', maxCustomers: 25, maxMonthlyJobs: 30,
          maxMonthlyQuotations: 10, maxMonthlyInvoices: 10, maxTechnicians: 1,
          customBranding: false, advancedReminders: false, detailedReports: false, extendedBackup: false,
        },
        usage: { periodKey: '2026-12', totalCustomers: 1, monthlyJobs: 1, monthlyQuotations: 0, monthlyInvoices: 0, activeTechnicians: 1 },
        referralCode: 'FP-COOLA1',
        referredByCode: null,
        acquisitionSource: 'direct',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'memberships', 'biz_a_owner_a'), {
        membershipId: 'biz_a_owner_a',
        businessId: 'biz_a',
        uid: 'owner_a',
        email: 'owner_a@coolair.in',
        displayName: 'Owner A',
        role: 'business_owner',
        status: 'active',
        technicianId: 'tech_owner_a',
        invitedByUid: null,
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'memberships', 'biz_a_tech_a'), {
        membershipId: 'biz_a_tech_a',
        businessId: 'biz_a',
        uid: 'tech_a',
        email: 'tech_a@coolair.in',
        displayName: 'Tech A',
        role: 'technician',
        status: 'active',
        technicianId: 'tech_a_profile',
        invitedByUid: 'owner_a',
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'customers', 'cust_a1'), {
        customerId: 'cust_a1',
        businessId: 'biz_a',
        name: 'Arun Kumar',
        phone: '+919840099999',
        address: { line1: '22 Adyar', city: 'Chennai', state: 'TN', postalCode: '600020', country: 'IN' },
        customerType: 'residential',
        equipmentProfiles: [],
        totalJobsCount: 0,
        isArchived: false,
        createdByUid: 'owner_a',
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'subscriptions', 'biz_a'), {
        businessId: 'biz_a',
        planId: 'free',
        provider: 'none',
        status: 'active',
      });

      await setDoc(doc(db, 'memberships', 'biz_b_owner_b'), {
        membershipId: 'biz_b_owner_b',
        businessId: 'biz_b',
        uid: 'owner_b',
        email: 'owner_b@austinair.com',
        displayName: 'Owner B',
        role: 'business_owner',
        status: 'active',
        technicianId: null,
        invitedByUid: null,
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      });
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  it('blocks unauthenticated and unverified access to business records', async () => {
    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertFails(getDoc(doc(anonDb, 'businesses', 'biz_a')));
    await assertFails(getDoc(doc(anonDb, 'customers', 'cust_a1')));

    const unverifiedDb = testEnv
      .authenticatedContext('owner_a', { email: 'owner_a@coolair.in', email_verified: false })
      .firestore();
    await assertFails(getDoc(doc(unverifiedDb, 'businesses', 'biz_a')));
  });

  it('enforces strict cross-tenant isolation between Business A and Business B', async () => {
    const ownerBDb = testEnv
      .authenticatedContext('owner_b', { email: 'owner_b@austinair.com', email_verified: true })
      .firestore();

    await assertFails(getDoc(doc(ownerBDb, 'businesses', 'biz_a')));
    await assertFails(getDoc(doc(ownerBDb, 'customers', 'cust_a1')));
    await assertFails(getDoc(doc(ownerBDb, 'subscriptions', 'biz_a')));
    await assertFails(updateDoc(doc(ownerBDb, 'customers', 'cust_a1'), { name: 'Hijacked' }));
  });

  it('blocks Business Owner from tampering with entitlements or subscriptions directly', async () => {
    const ownerADb = testEnv
      .authenticatedContext('owner_a', { email: 'owner_a@coolair.in', email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(ownerADb, 'subscriptions', 'biz_a')));
    await assertFails(updateDoc(doc(ownerADb, 'subscriptions', 'biz_a'), { planId: 'pro' }));
    await assertFails(
      updateDoc(doc(ownerADb, 'businesses', 'biz_a'), {
        'entitlements.planId': 'pro',
        'entitlements.maxCustomers': 99999,
      }),
    );
  });

  it('prevents Technician from reading subscriptions or escalating membership role', async () => {
    const techADb = testEnv
      .authenticatedContext('tech_a', { email: 'tech_a@coolair.in', email_verified: true })
      .firestore();

    await assertSucceeds(getDoc(doc(techADb, 'customers', 'cust_a1')));
    await assertFails(getDoc(doc(techADb, 'subscriptions', 'biz_a')));
    await assertFails(
      updateDoc(doc(techADb, 'memberships', 'biz_a_tech_a'), { role: 'business_owner' }),
    );
  });

  it('allows atomic Free-plan business onboarding for a newly verified user', async () => {
    const newUserDb = testEnv
      .authenticatedContext('new_owner', { email: 'new@hvac.us', email_verified: true })
      .firestore();
    const now = '2026-12-20T11:00:00.000Z';

    const batch = writeBatch(newUserDb);
    batch.set(doc(newUserDb, 'businesses', 'biz_new'), {
      businessId: 'biz_new',
      name: 'Austin HVAC Co',
      category: 'hvac',
      country: 'US',
      currency: 'USD',
      timezone: 'America/Chicago',
      email: 'new@hvac.us',
      phone: '+15125550199',
      address: { line1: '400 Congress Ave', city: 'Austin', state: 'TX', postalCode: '78701', country: 'US' },
      servicesOffered: ['AC Repair'],
      defaultServiceCategories: ['Repair'],
      taxSettings: { taxLabel: 'Sales Tax', taxId: null, defaultTaxRateBps: 800 },
      documentSettings: { quotationPrefix: 'QT', nextQuotationSeq: 1, invoicePrefix: 'INV', nextInvoiceSeq: 1, paymentTermsDays: 7, footerNotes: null, logoStoragePath: null },
      ownerUid: 'new_owner',
      entitlements: {
        planId: 'free', status: 'active', maxCustomers: 25, maxMonthlyJobs: 30,
        maxMonthlyQuotations: 10, maxMonthlyInvoices: 10, maxTechnicians: 1,
        customBranding: false, advancedReminders: false, detailedReports: false, extendedBackup: false,
      },
      usage: { periodKey: '2026-12', totalCustomers: 0, monthlyJobs: 0, monthlyQuotations: 0, monthlyInvoices: 0, activeTechnicians: 1 },
      referralCode: 'FP-AUST01',
      referredByCode: null,
      acquisitionSource: 'direct',
      status: 'active',
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(newUserDb, 'memberships', 'biz_new_new_owner'), {
      membershipId: 'biz_new_new_owner',
      businessId: 'biz_new',
      uid: 'new_owner',
      email: 'new@hvac.us',
      displayName: 'New Owner',
      role: 'business_owner',
      status: 'active',
      technicianId: 'tech_new_owner',
      invitedByUid: null,
      joinedAt: now,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(newUserDb, 'technicians', 'tech_new_owner'), {
      technicianId: 'tech_new_owner',
      businessId: 'biz_new',
      uid: 'new_owner',
      name: 'New Owner',
      phone: '+15125550199',
      email: 'new@hvac.us',
      skills: ['AC Repair'],
      availabilityStatus: 'available',
      activeJobsCount: 0,
      completedJobsCount: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    await assertSucceeds(batch.commit());
  });
});
