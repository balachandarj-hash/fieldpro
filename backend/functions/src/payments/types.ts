import type {
  BillingInterval,
  CountryCode,
  CurrencyCode,
  PaymentProvider,
  PlanTier,
  SubscriptionStatus,
} from '@fieldpro/shared-models';

export type NormalizedEventAction =
  | 'activated'
  | 'renewed'
  | 'payment_failed'
  | 'grace_period'
  | 'canceled'
  | 'expired'
  | 'refunded'
  | 'ignored';

export interface NormalizedSubscriptionEvent {
  provider: Exclude<PaymentProvider, 'none'>;
  providerEventId: string;
  eventType: string;
  action: NormalizedEventAction;
  businessId: string;
  planId: PlanTier;
  billingInterval: BillingInterval;
  country: CountryCode;
  currency: CurrencyCode;
  amountMinor: number;
  status: SubscriptionStatus;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  providerProductId?: string | null;
  currentPeriodStart?: string | null;
  currentPeriodEnd?: string | null;
  trialEnd?: string | null;
  gracePeriodEnd?: string | null;
  cancelAtPeriodEnd?: boolean;
  signatureVerified: boolean;
  payloadSummary: Record<string, string | number | boolean | null>;
}

export interface CreateCheckoutInput {
  businessId: string;
  ownerUid: string;
  ownerEmail: string;
  businessName: string;
  country: CountryCode;
  currency: CurrencyCode;
  interval: Exclude<BillingInterval, 'none'>;
  providerPlanOrPriceId: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionResult {
  provider: Exclude<PaymentProvider, 'none'>;
  checkoutUrl?: string;
  razorpaySubscriptionId?: string;
  razorpayKeyId?: string;
  providerCustomerId?: string | null;
}

export interface RefundResult {
  provider: Exclude<PaymentProvider, 'none'>;
  refundId: string;
  amountMinor: number;
  status: string;
}
