'use client';

import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import {
  DEFAULT_PLAN_CONFIG,
  type PlanDefinition,
  type PlanTier,
  type SubscriptionEvent,
  type SubscriptionRecord,
} from '@fieldpro/shared-models';
import { getFirebaseApp, getFirebaseDb } from './firebase';

export function subscribeRuntimePlanConfig(
  onData: (plans: Record<PlanTier, PlanDefinition>) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'platform_config', 'plans'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_PLAN_CONFIG);
        return;
      }
      const data = snap.data() as Partial<Record<PlanTier, PlanDefinition>>;
      onData({
        free: data.free ?? DEFAULT_PLAN_CONFIG.free,
        pro: data.pro ?? DEFAULT_PLAN_CONFIG.pro,
      });
    },
    () => {
      onData(DEFAULT_PLAN_CONFIG);
    },
  );
}

export function subscribeBusinessSubscription(
  businessId: string,
  onData: (sub: SubscriptionRecord | null) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'subscriptions', businessId),
    (snap) => {
      onData(snap.exists() ? (snap.data() as SubscriptionRecord) : null);
    },
    (err) => onError?.(err),
  );
}

export function subscribeSubscriptionEvents(
  businessId: string,
  onData: (events: SubscriptionEvent[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'subscription_events'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SubscriptionEvent)
        .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export async function initiateWebSubscriptionCheckout(params: {
  businessId: string;
  interval: 'monthly' | 'annual';
}): Promise<{
  provider: 'razorpay' | 'stripe';
  checkoutUrl?: string;
  razorpaySubscriptionId?: string;
  razorpayKeyId?: string;
}> {
  const functions = getFunctions(getFirebaseApp(), 'us-east1');
  const callable = httpsCallable<
    { businessId: string; interval: 'monthly' | 'annual'; successUrl: string; cancelUrl: string },
    {
      provider: 'razorpay' | 'stripe';
      checkoutUrl?: string;
      razorpaySubscriptionId?: string;
      razorpayKeyId?: string;
    }
  >(functions, 'createSubscriptionCheckout');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fieldpro.app';
  const result = await callable({
    businessId: params.businessId,
    interval: params.interval,
    successUrl: `${origin}/subscription?checkout=success`,
    cancelUrl: `${origin}/subscription?checkout=canceled`,
  });
  return result.data;
}

export async function openStripeCustomerPortal(businessId: string): Promise<string> {
  const functions = getFunctions(getFirebaseApp(), 'us-east1');
  const callable = httpsCallable<{ businessId: string; returnUrl: string }, { url: string }>(
    functions,
    'createStripeBillingPortal',
  );
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://fieldpro.app';
  const res = await callable({ businessId, returnUrl: `${origin}/subscription` });
  return res.data.url;
}

export async function requestSubscriptionCancellation(
  businessId: string,
): Promise<{ managedExternally: boolean; manageUrl?: string; cancelAtPeriodEnd?: boolean }> {
  const functions = getFunctions(getFirebaseApp(), 'us-east1');
  const callable = httpsCallable<
    { businessId: string },
    { managedExternally: boolean; manageUrl?: string; cancelAtPeriodEnd?: boolean }
  >(functions, 'cancelActiveSubscription');
  const res = await callable({ businessId });
  return res.data;
}
