import crypto from 'node:crypto';
import type {
  CheckoutSessionResult,
  CreateCheckoutInput,
  NormalizedEventAction,
  NormalizedSubscriptionEvent,
  RefundResult,
} from './types.js';
import type { SubscriptionStatus } from '@fieldpro/shared-models';

/**
 * Timing-safe HMAC-SHA256 verification for Razorpay webhook payloads (`X-Razorpay-Signature`).
 */
export function verifyRazorpayWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string,
  webhookSecret: string,
): boolean {
  if (!signatureHeader || !webhookSecret) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signatureHeader.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Timing-safe HMAC-SHA256 verification for Razorpay Checkout subscription callback.
 * Spec: HMAC_SHA256(razorpay_payment_id + "|" + razorpay_subscription_id, key_secret)
 */
export function verifyRazorpayCheckoutSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  keySecret: string;
}): boolean {
  if (!params.paymentId || !params.subscriptionId || !params.signature || !params.keySecret) {
    return false;
  }
  const payload = `${params.paymentId}|${params.subscriptionId}`;
  const expected = crypto.createHmac('sha256', params.keySecret).update(payload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.signature.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

/**
 * Creates a live Razorpay Subscription (India Web INR) via Razorpay REST API.
 * Secret key is injected server-side via Google Cloud Secret Manager and never returned to clients.
 */
export async function createRazorpaySubscriptionSession(
  input: CreateCheckoutInput,
  credentials: { keyId: string; keySecret: string },
): Promise<CheckoutSessionResult> {
  const authHeader = Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString('base64');
  const totalCount = input.interval === 'annual' ? 10 : 120;

  const response = await fetch('https://api.razorpay.com/v1/subscriptions', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      plan_id: input.providerPlanOrPriceId,
      total_count: totalCount,
      customer_notify: 1,
      notes: {
        businessId: input.businessId,
        ownerUid: input.ownerUid,
        billingInterval: input.interval,
        product: 'fieldpro_pro',
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay subscription creation failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { id: string; short_url?: string };
  return {
    provider: 'razorpay',
    razorpaySubscriptionId: data.id,
    razorpayKeyId: credentials.keyId,
    checkoutUrl: data.short_url,
  };
}

export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd: boolean,
  credentials: { keyId: string; keySecret: string },
): Promise<void> {
  const authHeader = Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString('base64');
  const response = await fetch(
    `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}/cancel`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0 }),
    },
  );
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay cancellation failed (${response.status}): ${errText}`);
  }
}

export async function issueRazorpayRefund(
  paymentId: string,
  amountMinor: number | undefined,
  credentials: { keyId: string; keySecret: string },
): Promise<RefundResult> {
  const authHeader = Buffer.from(`${credentials.keyId}:${credentials.keySecret}`).toString('base64');
  const response = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(amountMinor ? { amount: amountMinor } : {}),
    },
  );
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Razorpay refund failed (${response.status}): ${errText}`);
  }
  const data = (await response.json()) as { id: string; amount: number; status: string };
  return {
    provider: 'razorpay',
    refundId: data.id,
    amountMinor: data.amount,
    status: data.status,
  };
}

/**
 * Parses and normalizes a signature-verified Razorpay webhook event into FieldPro's canonical event shape.
 */
export function normalizeRazorpayWebhookEvent(
  eventId: string,
  payload: Record<string, unknown>,
): NormalizedSubscriptionEvent | null {
  const eventType = String(payload.event ?? '');
  const inner = (payload.payload ?? {}) as Record<string, { entity?: Record<string, unknown> }>;
  const subEntity = inner.subscription?.entity;
  const payEntity = inner.payment?.entity;
  const refundEntity = inner.refund?.entity;

  const notes = ((subEntity?.notes ?? payEntity?.notes ?? {}) as Record<string, string>);
  const businessId = notes.businessId;
  if (!businessId) return null;

  const billingInterval = notes.billingInterval === 'annual' ? 'annual' : 'monthly';
  const amountMinor = Number(payEntity?.amount ?? refundEntity?.amount ?? 29_900);
  const subId = (subEntity?.id as string | undefined) ?? null;
  const customerId = (subEntity?.customer_id as string | undefined) ?? null;
  const currentStartUnix = Number(subEntity?.current_start ?? 0);
  const currentEndUnix = Number(subEntity?.current_end ?? 0);

  let action: NormalizedEventAction = 'ignored';
  let status: SubscriptionStatus = 'active';
  let planId: 'free' | 'pro' = 'pro';
  let cancelAtPeriodEnd = false;
  let gracePeriodEnd: string | null = null;

  switch (eventType) {
    case 'subscription.authenticated':
    case 'subscription.activated':
      action = 'activated';
      status = 'active';
      break;
    case 'subscription.charged':
      action = 'renewed';
      status = 'active';
      break;
    case 'subscription.pending':
    case 'payment.failed':
      action = 'grace_period';
      status = 'grace_period';
      gracePeriodEnd = new Date(Date.now() + 3 * 86_400_000).toISOString();
      break;
    case 'subscription.cancelled':
      action = 'canceled';
      status = 'canceled';
      cancelAtPeriodEnd = true;
      break;
    case 'subscription.halted':
    case 'subscription.completed':
      action = 'expired';
      status = 'expired';
      planId = 'free';
      break;
    case 'refund.processed':
      action = 'refunded';
      status = 'canceled';
      planId = 'free';
      break;
    default:
      return null;
  }

  return {
    provider: 'razorpay',
    providerEventId: eventId,
    eventType,
    action,
    businessId,
    planId,
    billingInterval,
    country: 'IN',
    currency: 'INR',
    amountMinor: Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0,
    status,
    providerCustomerId: customerId,
    providerSubscriptionId: subId,
    providerProductId: (subEntity?.plan_id as string | undefined) ?? null,
    currentPeriodStart:
      currentStartUnix > 0 ? new Date(currentStartUnix * 1000).toISOString() : null,
    currentPeriodEnd: currentEndUnix > 0 ? new Date(currentEndUnix * 1000).toISOString() : null,
    gracePeriodEnd,
    cancelAtPeriodEnd,
    signatureVerified: true,
    payloadSummary: {
      paymentId: (payEntity?.id as string | undefined) ?? null,
      subscriptionId: subId,
      refundId: (refundEntity?.id as string | undefined) ?? null,
    },
  };
}
