import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN_CONFIG, type SubscriptionEvent, type SubscriptionRecord } from '@fieldpro/shared-models';
import { calculateDocumentTotals, evaluateQuota } from '@fieldpro/business-rules';
import { buildOnboardingRecords } from '../services/onboarding.js';
import {
  normalizeRazorpayWebhookEvent,
  verifyRazorpayWebhookSignature,
} from '../payments/razorpay_adapter.js';
import { computePlatformKpis } from '../admin/admin_service.js';
import {
  expectedDeletionPhrase,
  validateDeletionConfirmation,
} from '../services/compliance.js';

describe('Phase 9: End-to-End Automated Customer Funnel & Compliance Integration', () => {
  it('executes full India HVAC journey: onboarding -> Free quota gate -> GST quote -> verified Razorpay upgrade -> Pro unlock -> Admin MRR -> deletion guard', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');

    // Step 1-7: Automated Onboarding creates Free workspace with INR & 18% GST
    const bundle = buildOnboardingRecords({
      uid: 'uid_hvac_chennai',
      userEmail: 'owner@chennaicool.in',
      displayName: 'Karthik HVAC',
      rawPayload: {
        businessName: 'Chennai Cool Air Services',
        category: 'ac_repair',
        country: 'IN',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        businessEmail: 'owner@chennaicool.in',
        contactNumber: '+919840012345',
        address: {
          line1: '12 Anna Salai',
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600002',
          country: 'IN',
        },
        technicianCount: 2,
        servicesOffered: ['AC Repair', 'AMC Service'],
      },
      now,
    });

    expect(bundle.business.country).toBe('IN');
    expect(bundle.business.currency).toBe('INR');
    expect(bundle.business.entitlements.planId).toBe('free');
    expect(bundle.business.entitlements.maxCustomers).toBe(25);

    // Step 8-10: Usage hits Free customer ceiling (25/25) -> upgrade offer triggered
    const blockedQuota = evaluateQuota('customers', bundle.business.entitlements, {
      ...bundle.business.usage,
      totalCustomers: 25,
    });
    expect(blockedQuota.allowed).toBe(false);
    expect(blockedQuota.isNearLimit).toBe(true);
    expect(blockedQuota.usagePercent).toBe(100);

    // GST Quotation calculation in integer minor units (₹2,000 + 18% GST = ₹2,360)
    const quoteTotals = calculateDocumentTotals({
      country: 'IN',
      lineItems: [
        {
          id: 'li_1',
          description: 'Split AC Compressor Gas Refill',
          quantity: 1,
          unitPriceMinor: 200_000,
          taxRateBps: 1800,
        },
      ],
      discountMinor: 0,
    });
    expect(quoteTotals.subtotalMinor).toBe(200_000);
    expect(quoteTotals.taxTotalMinor).toBe(36_000);
    expect(quoteTotals.grandTotalMinor).toBe(236_000);

    // Step 11-15: Razorpay webhook verified server-side via HMAC-SHA256
    const webhookSecret = 'rzp_test_whsec_funnel';
    const rawBody = JSON.stringify({
      event: 'subscription.activated',
      payload: {
        subscription: {
          entity: {
            id: 'sub_rzp_live_001',
            customer_id: 'cust_rzp_001',
            plan_id: 'plan_in_pro_monthly',
            current_start: Math.floor(now.getTime() / 1000),
            current_end: Math.floor((now.getTime() + 30 * 86400 * 1000) / 1000),
            notes: {
              businessId: bundle.business.businessId,
              billingInterval: 'monthly',
            },
          },
        },
        payment: {
          entity: {
            amount: 29_900,
            currency: 'INR',
          },
        },
      },
    });
    const sig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    expect(verifyRazorpayWebhookSignature(rawBody, sig, webhookSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(rawBody, 'forged_sig', webhookSecret)).toBe(false);

    const normalized = normalizeRazorpayWebhookEvent('evt_rzp_001', JSON.parse(rawBody));
    expect(normalized).not.toBeNull();
    expect(normalized?.eventType).toBe('subscription.activated');
    expect(normalized?.action).toBe('activated');
    expect(normalized?.status).toBe('active');
    expect(normalized?.businessId).toBe(bundle.business.businessId);
    expect(normalized?.amountMinor).toBe(29_900);

    // Entitlement upgrades to Pro -> 25+ customers now unlocked
    const proEntitlements = {
      ...DEFAULT_PLAN_CONFIG.pro.entitlements,
      status: 'active' as const,
    };
    const unlockedQuota = evaluateQuota('customers', proEntitlements, {
      ...bundle.business.usage,
      totalCustomers: 25,
    });
    expect(unlockedQuota.allowed).toBe(true);

    // Admin Dashboard KPI rollup immediately reflects new Pro MRR (₹299/mo)
    const activeSub: SubscriptionRecord = {
      ...bundle.subscription,
      planId: 'pro',
      billingInterval: 'monthly',
      provider: 'razorpay',
      status: 'active',
      priceMinor: 29_900,
      updatedAt: now.toISOString(),
    };
    const subEvent: SubscriptionEvent = {
      eventId: 'razorpay_evt_rzp_001',
      businessId: bundle.business.businessId,
      provider: 'razorpay',
      providerEventId: 'evt_rzp_001',
      eventType: 'subscription_activated',
      amountMinor: 29_900,
      currency: 'INR',
      status: 'processed',
      signatureVerified: true,
      payloadSummary: {},
      receivedAt: now.toISOString(),
      processedAt: now.toISOString(),
    };
    const kpis = computePlatformKpis({
      businesses: [{ ...bundle.business, entitlements: proEntitlements }],
      users: [],
      subscriptions: [activeSub],
      subscriptionEvents: [subEvent],
      supportConversations: [],
      now,
    });
    expect(kpis.proSubscriptions).toBe(1);
    expect(kpis.mrrInrMinor).toBe(29_900);
    expect(kpis.revenueByCountry.IN.collected30dMinor).toBe(29_900);

    // DPDP / CCPA Workspace Deletion confirmation phrase check
    expect(() =>
      validateDeletionConfirmation(bundle.business.businessId, 'delete wrong'),
    ).toThrow(/Confirmation phrase mismatch/);
    expect(() =>
      validateDeletionConfirmation(
        bundle.business.businessId,
        expectedDeletionPhrase(bundle.business.businessId),
      ),
    ).not.toThrow();
  });
});
