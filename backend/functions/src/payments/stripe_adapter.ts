import crypto from 'node:crypto';
import type { SubscriptionStatus } from '@fieldpro/shared-models';
import type {
  CheckoutSessionResult,
  CreateCheckoutInput,
  NormalizedEventAction,
  NormalizedSubscriptionEvent,
  RefundResult,
} from './types.js';

const STRIPE_TOLERANCE_SECONDS = 300; // 5-minute replay window

/**
 * Timing-safe verification of Stripe `Stripe-Signature` header (`t=<ts>,v1=<hex>`).
 */
export function verifyStripeWebhookSignature(params: {
  rawBody: Buffer | string;
  signatureHeader: string;
  webhookSecret: string;
  nowSeconds?: number;
}): boolean {
  const { rawBody, signatureHeader, webhookSecret } = params;
  if (!signatureHeader || !webhookSecret) return false;

  const parts = signatureHeader.split(',').map((p) => p.trim());
  const timestampPart = parts.find((p) => p.startsWith('t='));
  const v1Sigs = parts.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  if (!timestampPart || v1Sigs.length === 0) return false;

  const timestamp = Number(timestampPart.slice(2));
  const nowSec = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!Number.isFinite(timestamp) || Math.abs(nowSec - timestamp) > STRIPE_TOLERANCE_SECONDS) {
    return false;
  }

  const signedPayload = `${timestamp}.${Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : rawBody}`;
  const expected = crypto.createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');

  return v1Sigs.some((sig) => {
    const receivedBuf = Buffer.from(sig, 'utf8');
    if (receivedBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(expectedBuf, receivedBuf);
  });
}

export async function createStripeCheckoutSession(
  input: CreateCheckoutInput,
  secretKey: string,
): Promise<CheckoutSessionResult> {
  const body = new URLSearchParams({
    mode: 'subscription',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    customer_email: input.ownerEmail,
    'line_items[0][price]': input.providerPlanOrPriceId,
    'line_items[0][quantity]': '1',
    'metadata[businessId]': input.businessId,
    'metadata[ownerUid]': input.ownerUid,
    'metadata[billingInterval]': input.interval,
    'subscription_data[metadata][businessId]': input.businessId,
    'subscription_data[metadata][billingInterval]': input.interval,
  });

  const response = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Stripe Checkout creation failed (${response.status}): ${errText}`);
  }

  const data = (await response.json()) as { url: string; customer?: string | null };
  return {
    provider: 'stripe',
    checkoutUrl: data.url,
    providerCustomerId: data.customer ?? null,
  };
}

export async function createStripeCustomerPortalSession(
  customerId: string,
  returnUrl: string,
  secretKey: string,
): Promise<string> {
  const body = new URLSearchParams({
    customer: customerId,
    return_url: returnUrl,
  });

  const response = await fetch('https://api.stripe.com/v1/billing_portal/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Stripe Billing Portal creation failed (${response.status}): ${errText}`);
  }
  const data = (await response.json()) as { url: string };
  return data.url;
}

export async function cancelStripeSubscription(
  subscriptionId: string,
  cancelAtPeriodEnd: boolean,
  secretKey: string,
): Promise<void> {
  const url = `https://api.stripe.com/v1/subscriptions/${encodeURIComponent(subscriptionId)}`;
  const response = cancelAtPeriodEnd
    ? await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${secretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ cancel_at_period_end: 'true' }).toString(),
      })
    : await fetch(url, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${secretKey}` },
      });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Stripe cancellation failed (${response.status}): ${errText}`);
  }
}

export async function issueStripeRefund(
  paymentIntentOrChargeId: string,
  amountMinor: number | undefined,
  secretKey: string,
): Promise<RefundResult> {
  const params = new URLSearchParams();
  if (paymentIntentOrChargeId.startsWith('pi_')) {
    params.set('payment_intent', paymentIntentOrChargeId);
  } else {
    params.set('charge', paymentIntentOrChargeId);
  }
  if (amountMinor) {
    params.set('amount', String(amountMinor));
  }

  const response = await fetch('https://api.stripe.com/v1/refunds', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Stripe refund failed (${response.status}): ${errText}`);
  }
  const data = (await response.json()) as { id: string; amount: number; status: string };
  return {
    provider: 'stripe',
    refundId: data.id,
    amountMinor: data.amount,
    status: data.status,
  };
}

export function normalizeStripeWebhookEvent(
  event: Record<string, unknown>,
): NormalizedSubscriptionEvent | null {
  const providerEventId = String(event.id ?? '');
  const eventType = String(event.type ?? '');
  const dataObj = ((event.data as { object?: Record<string, unknown> } | undefined)?.object ??
    {}) as Record<string, unknown>;
  const metadata = ((dataObj.metadata ??
    (dataObj.subscription_details as { metadata?: Record<string, string> } | undefined)?.metadata ??
    {}) as Record<string, string>);
  const businessId = metadata.businessId;
  if (!providerEventId || !businessId) return null;

  const billingInterval = metadata.billingInterval === 'annual' ? 'annual' : 'monthly';
  const amountMinor = Number(dataObj.amount_paid ?? dataObj.amount_total ?? dataObj.amount_refunded ?? 999);
  const customerId = (dataObj.customer as string | undefined) ?? null;
  const subId =
    (typeof dataObj.subscription === 'string'
      ? dataObj.subscription
      : (dataObj.id as string | undefined)) ?? null;
  const periodStartUnix = Number(dataObj.current_period_start ?? 0);
  const periodEndUnix = Number(dataObj.current_period_end ?? 0);

  let action: NormalizedEventAction = 'ignored';
  let status: SubscriptionStatus = 'active';
  let planId: 'free' | 'pro' = 'pro';
  let cancelAtPeriodEnd = Boolean(dataObj.cancel_at_period_end);
  let gracePeriodEnd: string | null = null;

  switch (eventType) {
    case 'checkout.session.completed':
    case 'customer.subscription.created':
      action = 'activated';
      status = dataObj.status === 'trialing' ? 'trialing' : 'active';
      break;
    case 'invoice.paid':
      action = 'renewed';
      status = 'active';
      break;
    case 'customer.subscription.updated': {
      const rawSt = String(dataObj.status ?? 'active');
      if (rawSt === 'trialing') {
        action = 'activated';
        status = 'trialing';
      } else if (rawSt === 'past_due' || rawSt === 'unpaid') {
        action = 'grace_period';
        status = 'grace_period';
        gracePeriodEnd = new Date(Date.now() + 3 * 86_400_000).toISOString();
      } else if (rawSt === 'canceled') {
        action = 'canceled';
        status = 'canceled';
        cancelAtPeriodEnd = true;
      } else {
        action = 'renewed';
        status = 'active';
      }
      break;
    }
    case 'invoice.payment_failed':
      action = 'grace_period';
      status = 'grace_period';
      gracePeriodEnd = new Date(Date.now() + 3 * 86_400_000).toISOString();
      break;
    case 'customer.subscription.deleted':
      action = 'expired';
      status = 'expired';
      planId = 'free';
      break;
    case 'charge.refunded':
      action = 'refunded';
      status = 'canceled';
      planId = 'free';
      break;
    default:
      return null;
  }

  return {
    provider: 'stripe',
    providerEventId,
    eventType,
    action,
    businessId,
    planId,
    billingInterval,
    country: 'US',
    currency: 'USD',
    amountMinor: Number.isFinite(amountMinor) ? Math.round(amountMinor) : 0,
    status,
    providerCustomerId: customerId,
    providerSubscriptionId: subId,
    currentPeriodStart:
      periodStartUnix > 0 ? new Date(periodStartUnix * 1000).toISOString() : null,
    currentPeriodEnd: periodEndUnix > 0 ? new Date(periodEndUnix * 1000).toISOString() : null,
    gracePeriodEnd,
    cancelAtPeriodEnd,
    signatureVerified: true,
    payloadSummary: {
      invoiceId: eventType.startsWith('invoice.') ? String(dataObj.id ?? '') : null,
      subscriptionId: subId,
    },
  };
}
