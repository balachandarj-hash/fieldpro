import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PLAN_CONFIG,
  type Business,
  type SubscriptionEvent,
  type SubscriptionRecord,
  type SupportConversation,
  type UserProfile,
} from '@fieldpro/shared-models';
import {
  SUPER_ADMIN_EMAIL,
  assertSuperAdminAuth,
  computePlatformKpis,
  isSuperAdminAuth,
  validatePlanConfigUpdate,
} from './admin_service.js';

function makeBusiness(
  partial: Partial<Business> & { businessId: string; country: 'IN' | 'US' },
): Business {
  const now = '2026-12-20T00:00:00.000Z';
  return {
    businessId: partial.businessId,
    name: partial.name ?? `Biz ${partial.businessId}`,
    category: 'hvac',
    country: partial.country,
    currency: partial.country === 'IN' ? 'INR' : 'USD',
    timezone: partial.country === 'IN' ? 'Asia/Kolkata' : 'America/New_York',
    email: `${partial.businessId}@example.com`,
    phone: '+1000000000',
    address: {
      line1: 'Main St',
      city: 'City',
      state: 'State',
      postalCode: '10001',
      country: partial.country,
    },
    servicesOffered: ['AC Repair'],
    defaultServiceCategories: ['AC Repair'],
    taxSettings: {
      taxLabel: partial.country === 'IN' ? 'GST' : 'Sales Tax',
      defaultTaxRateBps: partial.country === 'IN' ? 1800 : 825,
    },
    documentSettings: {
      quotationPrefix: 'QT',
      invoicePrefix: 'INV',
      nextQuotationSeq: 1,
      nextInvoiceSeq: 1,
      paymentTermsDays: 7,
    },
    ownerUid: `owner_${partial.businessId}`,
    entitlements: {
      ...DEFAULT_PLAN_CONFIG.free.entitlements,
      status: 'active',
      ...(partial.entitlements ?? {}),
    },
    usage: {
      periodKey: '2026-12',
      totalCustomers: 10,
      monthlyJobs: 12,
      monthlyQuotations: 5,
      monthlyInvoices: 4,
      activeTechnicians: 1,
      ...(partial.usage ?? {}),
    },
    referralCode: `REF_${partial.businessId}`,
    acquisitionSource: partial.acquisitionSource ?? 'organic',
    status: partial.status ?? 'active',
    createdAt: now,
    updatedAt: now,
  };
}

describe('Phase 8: Super Admin RBAC, KPI Analytics & Plan Validation', () => {
  it('enforces verified Super Admin email or custom claim strictly', () => {
    expect(isSuperAdminAuth(null)).toBe(false);
    expect(
      isSuperAdminAuth({
        uid: 'u1',
        token: { email: SUPER_ADMIN_EMAIL, email_verified: false },
      }),
    ).toBe(false);
    expect(
      isSuperAdminAuth({
        uid: 'u2',
        token: { email: 'owner@coolair.in', email_verified: true },
      }),
    ).toBe(false);
    expect(
      isSuperAdminAuth({
        uid: 'u3',
        token: { email: SUPER_ADMIN_EMAIL, email_verified: true },
      }),
    ).toBe(true);
    expect(
      isSuperAdminAuth({
        uid: 'u4',
        token: { email: 'ops@fieldpro.app', email_verified: true, super_admin: true },
      }),
    ).toBe(true);
    expect(() =>
      assertSuperAdminAuth({
        uid: 'u2',
        token: { email: 'owner@coolair.in', email_verified: true },
      }),
    ).toThrow(/PERMISSION_DENIED/);
  });

  it('computes MRR (monthly + normalized annual), country revenue, retention, and health accurately', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    const businesses: Business[] = [
      makeBusiness({
        businessId: 'biz_in_pro',
        country: 'IN',
        acquisitionSource: 'organic',
        usage: {
          periodKey: '2026-12',
          totalCustomers: 40,
          monthlyJobs: 25,
          monthlyQuotations: 12,
          monthlyInvoices: 10,
          activeTechnicians: 3,
        },
      }),
      makeBusiness({
        businessId: 'biz_us_pro_annual',
        country: 'US',
        acquisitionSource: 'campaign',
        usage: {
          periodKey: '2026-12',
          totalCustomers: 60,
          monthlyJobs: 35,
          monthlyQuotations: 15,
          monthlyInvoices: 14,
          activeTechnicians: 4,
        },
      }),
      makeBusiness({
        businessId: 'biz_in_free',
        country: 'IN',
        acquisitionSource: 'referral',
      }),
    ];

    const users: UserProfile[] = [
      {
        uid: 'u1',
        email: 'a@in.com',
        emailVerified: true,
        displayName: 'A',
        preferredLocale: 'en-IN',
        defaultBusinessId: 'biz_in_pro',
        platformRole: 'user',
        fcmTokens: [],
        marketingConsent: { emailOptIn: true, updatedAt: now.toISOString() },
        onboardingCompleted: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      {
        uid: 'u2',
        email: 'b@us.com',
        emailVerified: false,
        displayName: 'B',
        preferredLocale: 'en-US',
        defaultBusinessId: 'biz_us_pro_annual',
        platformRole: 'user',
        fcmTokens: [],
        marketingConsent: { emailOptIn: false, updatedAt: now.toISOString() },
        onboardingCompleted: true,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ];

    const subscriptions: SubscriptionRecord[] = [
      {
        businessId: 'biz_in_pro',
        planId: 'pro',
        billingInterval: 'monthly',
        status: 'active',
        provider: 'razorpay',
        country: 'IN',
        currency: 'INR',
        priceMinor: 29_900,
        cancelAtPeriodEnd: false,
        lastVerifiedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      {
        businessId: 'biz_us_pro_annual',
        planId: 'pro',
        billingInterval: 'annual',
        status: 'active',
        provider: 'stripe',
        country: 'US',
        currency: 'USD',
        priceMinor: 9_990,
        cancelAtPeriodEnd: false,
        lastVerifiedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      {
        businessId: 'biz_in_free',
        planId: 'free',
        billingInterval: 'none',
        status: 'active',
        provider: 'none',
        country: 'IN',
        currency: 'INR',
        priceMinor: 0,
        cancelAtPeriodEnd: false,
        lastVerifiedAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ];

    const events: SubscriptionEvent[] = [
      {
        eventId: 'evt_1',
        provider: 'razorpay',
        providerEventId: 'rzp_1',
        businessId: 'biz_in_pro',
        eventType: 'subscription_activated',
        amountMinor: 29_900,
        currency: 'INR',
        signatureVerified: true,
        status: 'processed',
        payloadSummary: {},
        receivedAt: '2026-12-10T10:00:00.000Z',
        processedAt: '2026-12-10T10:00:00.000Z',
      },
      {
        eventId: 'evt_2',
        provider: 'stripe',
        providerEventId: 'str_2',
        businessId: 'biz_us_pro_annual',
        eventType: 'payment_succeeded',
        amountMinor: 9_990,
        currency: 'USD',
        signatureVerified: true,
        status: 'processed',
        payloadSummary: {},
        receivedAt: '2026-12-15T10:00:00.000Z',
        processedAt: '2026-12-15T10:00:00.000Z',
      },
      {
        eventId: 'evt_3',
        provider: 'razorpay',
        providerEventId: 'rzp_3',
        businessId: 'biz_in_free',
        eventType: 'payment_failed',
        amountMinor: 29_900,
        currency: 'INR',
        signatureVerified: true,
        status: 'processed',
        payloadSummary: {},
        receivedAt: '2026-12-18T10:00:00.000Z',
        processedAt: '2026-12-18T10:00:00.000Z',
      },
    ];

    const tickets: Array<Omit<SupportConversation, 'messages'>> = [
      {
        conversationId: 'conv_1',
        businessId: 'biz_in_pro',
        userUid: 'u1',
        ticketNumber: 'SUP-2026-0001',
        subject: 'Security question',
        category: 'security_incident',
        status: 'escalated_open',
        priority: 'critical',
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ];

    const kpis = computePlatformKpis({
      businesses,
      users,
      subscriptions,
      subscriptionEvents: events,
      supportConversations: tickets,
      now,
    });

    expect(kpis.totalBusinesses).toBe(3);
    expect(kpis.activeUsers).toBe(1);
    expect(kpis.proSubscriptions).toBe(2);
    expect(kpis.freeSubscriptions).toBe(1);
    expect(kpis.mrrInrMinor).toBe(29_900); // ₹299/mo
    expect(kpis.mrrUsdMinor).toBe(Math.round(9_990 / 12)); // $99.90 / 12 = 833 cents
    expect(kpis.revenueByCountry.IN.collected30dMinor).toBe(29_900);
    expect(kpis.revenueByCountry.US.collected30dMinor).toBe(9_990);
    expect(kpis.paymentFailures30d).toBe(1);
    expect(kpis.cancellations30d).toBe(0);
    expect(kpis.retentionRatePct).toBe(100);
    expect(kpis.productUsage.totalCustomers).toBe(110);
    expect(kpis.productUsage.monthlyJobs).toBe(72);
    expect(kpis.acquisitionSources).toEqual({
      organic: 1,
      campaign: 1,
      referral: 1,
    });
    expect(kpis.supportMetrics.criticalOpen).toBe(1);
    expect(kpis.systemHealth.status).toBe('degraded');
  });

  it('rejects invalid runtime pricing updates (non-zero Free plan or negative Pro price)', () => {
    const valid = validatePlanConfigUpdate({
      free: DEFAULT_PLAN_CONFIG.free,
      pro: DEFAULT_PLAN_CONFIG.pro,
    });
    expect(valid.pro.pricing.IN.monthlyMinor).toBe(29_900);

    const invalidFree = structuredClone(DEFAULT_PLAN_CONFIG.free);
    invalidFree.pricing.IN.monthlyMinor = 100;
    expect(() =>
      validatePlanConfigUpdate({ free: invalidFree, pro: DEFAULT_PLAN_CONFIG.pro }),
    ).toThrow(/Free plan pricing/);

    const invalidPro = structuredClone(DEFAULT_PLAN_CONFIG.pro);
    invalidPro.pricing.US.monthlyMinor = 0;
    expect(() =>
      validatePlanConfigUpdate({ free: DEFAULT_PLAN_CONFIG.free, pro: invalidPro }),
    ).toThrow(/positive minor-unit integers/);
  });
});
