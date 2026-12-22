import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { SubscriptionRecord } from '@fieldpro/shared-models';
import {
  normalizeRazorpayWebhookEvent,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from './razorpay_adapter.js';
import {
  normalizeStripeWebhookEvent,
  verifyStripeWebhookSignature,
} from './stripe_adapter.js';
import {
  decodeGooglePlayRtdnMessage,
  normalizeGooglePlaySubscriptionV2,
} from './google_play_adapter.js';
import {
  assertNoCrossProviderConflict,
  resolveEntitlementsForStatus,
} from './entitlement_engine.js';

describe('@fieldpro/functions Phase 6 payments & entitlement engine', () => {
  it('verifies Razorpay checkout and webhook HMAC-SHA256 signatures strictly', () => {
    const secret = 'rzp_test_secret_123';
    const paymentId = 'pay_ABC123';
    const subscriptionId = 'sub_XYZ789';
    const validCheckoutSig = crypto
      .createHmac('sha256', secret)
      .update(`${paymentId}|${subscriptionId}`)
      .digest('hex');

    expect(
      verifyRazorpayCheckoutSignature({
        paymentId,
        subscriptionId,
        signature: validCheckoutSig,
        keySecret: secret,
      }),
    ).toBe(true);

    expect(
      verifyRazorpayCheckoutSignature({
        paymentId,
        subscriptionId,
        signature: 'tampered_signature',
        keySecret: secret,
      }),
    ).toBe(false);

    const rawBody = JSON.stringify({ event: 'subscription.activated' });
    const webhookSecret = 'whsec_rzp_456';
    const validWebhookSig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    expect(verifyRazorpayWebhookSignature(rawBody, validWebhookSig, webhookSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(`${rawBody} `, validWebhookSig, webhookSecret)).toBe(
      false,
    );
  });

  it('normalizes Razorpay India webhook into INR Pro activation', () => {
    const normalized = normalizeRazorpayWebhookEvent('evt_rzp_1', {
      event: 'subscription.charged',
      payload: {
        subscription: {
          entity: {
            id: 'sub_in_1',
            plan_id: 'plan_in_monthly',
            customer_id: 'cust_in_1',
            notes: { businessId: 'biz_in_1', billingInterval: 'monthly' },
            current_start: 1766200000,
            current_end: 1768800000,
          },
        },
        payment: {
          entity: { id: 'pay_in_1', amount: 29900 },
        },
      },
    });

    expect(normalized).not.toBeNull();
    expect(normalized!.country).toBe('IN');
    expect(normalized!.currency).toBe('INR');
    expect(normalized!.amountMinor).toBe(29900);
    expect(normalized!.planId).toBe('pro');
    expect(normalized!.action).toBe('renewed');
  });

  it('verifies Stripe webhook signature with replay window protection', () => {
    const rawBody = JSON.stringify({
      id: 'evt_stripe_1',
      type: 'invoice.paid',
      data: {
        object: {
          id: 'in_1',
          customer: 'cus_us_1',
          subscription: 'sub_us_1',
          amount_paid: 999,
          subscription_details: {
            metadata: { businessId: 'biz_us_1', billingInterval: 'monthly' },
          },
        },
      },
    });
    const secret = 'whsec_stripe_test_789';
    const ts = 1766200000;
    const v1 = crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex');

    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: `t=${ts},v1=${v1}`,
        webhookSecret: secret,
        nowSeconds: ts + 60,
      }),
    ).toBe(true);

    // Expired timestamp (> 300s) MUST fail
    expect(
      verifyStripeWebhookSignature({
        rawBody,
        signatureHeader: `t=${ts},v1=${v1}`,
        webhookSecret: secret,
        nowSeconds: ts + 400,
      }),
    ).toBe(false);

    const normalized = normalizeStripeWebhookEvent(JSON.parse(rawBody));
    expect(normalized?.currency).toBe('USD');
    expect(normalized?.amountMinor).toBe(999);
    expect(normalized?.businessId).toBe('biz_us_1');
  });

  it('decodes Google Play RTDN and normalizes Subscriptions V2 states', () => {
    const rawRtdn = {
      packageName: 'com.fieldpro.fieldpro_mobile',
      subscriptionNotification: {
        version: '1.0',
        notificationType: 6, // IN_GRACE_PERIOD
        purchaseToken: 'play_tok_xyz',
      },
    };
    const b64 = Buffer.from(JSON.stringify(rawRtdn), 'utf8').toString('base64');
    const decoded = decodeGooglePlayRtdnMessage(b64);
    expect(decoded.subscriptionNotification?.purchaseToken).toBe('play_tok_xyz');

    const normalized = normalizeGooglePlaySubscriptionV2({
      purchaseToken: 'play_tok_xyz',
      providerEventId: 'msg_1_6',
      notificationType: 6,
      apiResponse: {
        subscriptionState: 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD',
        externalAccountIdentifiers: { obfuscatedExternalAccountId: 'biz_in_1' },
        regionCode: 'IN',
        lineItems: [{ productId: 'fieldpro_pro_monthly', expiryTime: '2027-01-20T00:00:00Z' }],
      },
    });

    expect(normalized?.provider).toBe('google_play');
    expect(normalized?.status).toBe('grace_period');
    expect(normalized?.planId).toBe('pro');
  });

  it('enforces server entitlement transitions and single-active-subscription guard', () => {
    const activePro = resolveEntitlementsForStatus('pro', 'active');
    expect(activePro.planId).toBe('pro');
    expect(activePro.customBranding).toBe(true);
    expect(activePro.maxTechnicians).toBe(999_999);

    const gracePro = resolveEntitlementsForStatus('pro', 'grace_period');
    expect(gracePro.planId).toBe('pro');

    const expiredFree = resolveEntitlementsForStatus('pro', 'expired');
    expect(expiredFree.planId).toBe('free');
    expect(expiredFree.maxCustomers).toBe(25);
    expect(expiredFree.customBranding).toBe(false);

    const existingPlaySub: SubscriptionRecord = {
      businessId: 'biz_1',
      planId: 'pro',
      billingInterval: 'monthly',
      provider: 'google_play',
      country: 'IN',
      currency: 'INR',
      priceMinor: 29900,
      status: 'active',
      cancelAtPeriodEnd: false,
      lastVerifiedAt: '2026-12-20T00:00:00Z',
      updatedAt: '2026-12-20T00:00:00Z',
    };

    expect(() => assertNoCrossProviderConflict(existingPlaySub, 'razorpay')).toThrow(/CONFLICT/);
    expect(() => assertNoCrossProviderConflict(existingPlaySub, 'google_play')).not.toThrow();
  });
});
