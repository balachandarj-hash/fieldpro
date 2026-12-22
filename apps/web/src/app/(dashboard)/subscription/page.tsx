'use client';

import React, { useEffect, useState } from 'react';
import { Check, CreditCard, ExternalLink, ShieldCheck } from 'lucide-react';
import {
  DEFAULT_PLAN_CONFIG,
  type PlanDefinition,
  type PlanTier,
  type SubscriptionEvent,
  type SubscriptionRecord,
} from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import { useRegion } from '@/lib/region';
import {
  initiateWebSubscriptionCheckout,
  openStripeCustomerPortal,
  requestSubscriptionCancellation,
  subscribeBusinessSubscription,
  subscribeRuntimePlanConfig,
  subscribeSubscriptionEvents,
} from '@/lib/subscription-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function SubscriptionPage() {
  const { activeBusiness, membership } = useAuth();
  const { country: detectedCountry } = useRegion();
  const [plans, setPlans] = useState<Record<PlanTier, PlanDefinition>>(DEFAULT_PLAN_CONFIG);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);
  const [events, setEvents] = useState<SubscriptionEvent[]>([]);
  const [interval, setInterval] = useState<'monthly' | 'annual'>('monthly');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isOwner = membership?.role === 'business_owner';

  useEffect(() => {
    const uPlans = subscribeRuntimePlanConfig(setPlans);
    if (!activeBusiness) {
      return () => uPlans();
    }
    const uSub = subscribeBusinessSubscription(activeBusiness.businessId, setSubscription);
    const uEvents =
      membership?.role === 'business_owner'
        ? subscribeSubscriptionEvents(activeBusiness.businessId, setEvents)
        : () => {};
    return () => {
      uPlans();
      uSub();
      uEvents();
    };
  }, [activeBusiness, membership?.role]);

  const country = activeBusiness?.country ?? detectedCountry;
  const proPricing = plans.pro.pricing[country];
  const proPriceMinor = interval === 'annual' ? proPricing.annualMinor : proPricing.monthlyMinor;
  const isPro = activeBusiness?.entitlements.planId === 'pro';

  const handleUpgrade = async () => {
    if (!activeBusiness) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const session = await initiateWebSubscriptionCheckout({
        businessId: activeBusiness.businessId,
        interval,
      });
      if (session.checkoutUrl) {
        window.location.assign(session.checkoutUrl);
      } else if (session.razorpaySubscriptionId) {
        setFeedback(
          `Razorpay subscription session ${session.razorpaySubscriptionId} initialized. Complete checkout in the Razorpay modal to verify server-side.`,
        );
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Checkout requires deployed Cloud Functions with Razorpay/Stripe secrets in Secret Manager.',
      );
    } finally {
      setBusy(false);
    }
  };

  const handleManageStripe = async () => {
    if (!activeBusiness) return;
    setError(null);
    setBusy(true);
    try {
      const url = await openStripeCustomerPortal(activeBusiness.businessId);
      window.location.assign(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open Stripe Billing Portal.');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!activeBusiness) return;
    setError(null);
    setFeedback(null);
    setBusy(true);
    try {
      const res = await requestSubscriptionCancellation(activeBusiness.businessId);
      if (res.managedExternally && res.manageUrl) {
        setFeedback(`Manage your Android subscription directly in Google Play: ${res.manageUrl}`);
      } else {
        setFeedback('Cancellation scheduled at period end. All your historical business records remain safe.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel subscription.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <WorkspaceGate
      title="Subscription & Billing"
      subtitle="Server-controlled entitlements synchronized across Web (Razorpay / Stripe) and Android (Google Play)."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Subscription &amp; Billing
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              One central entitlement unlocks both the Responsive Web Dashboard and Native Android
              App.
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold uppercase ${
              isPro ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-200 text-slate-800'
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            {isPro ? 'Pro Active' : 'Free Plan'}
          </span>
        </div>

        {/* Active Entitlement Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Current Plan</p>
              <p className="mt-1 text-lg font-bold text-slate-900 uppercase">
                {activeBusiness?.entitlements.planId ?? 'free'}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Billing Provider</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 capitalize">
                {(subscription?.provider ?? 'none').replace('_', ' ')}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Status</p>
              <p className="mt-1 text-sm font-semibold text-slate-800 capitalize">
                {(subscription?.status ?? activeBusiness?.entitlements.status ?? 'active').replace(
                  '_',
                  ' ',
                )}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase">Next Renewal / End</p>
              <p className="mt-1 text-sm font-semibold text-slate-800">
                {subscription?.currentPeriodEnd ? subscription.currentPeriodEnd.slice(0, 10) : '—'}
              </p>
            </div>
          </div>

          {isOwner && isPro && (
            <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              {subscription?.provider === 'stripe' && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleManageStripe()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Stripe Billing Portal
                </button>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCancel()}
                className="rounded-xl border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Cancel Subscription
              </button>
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
            {error}
          </div>
        )}
        {feedback && (
          <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900">
            {feedback}
          </div>
        )}

        {/* Upgrade Card */}
        {!isPro && (
          <div className="rounded-2xl border-2 border-blue-700 bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Upgrade to FieldPro Pro</h2>
                <p className="mt-1 text-sm text-slate-600">
                  {country === 'IN'
                    ? 'India Web Checkout via Razorpay (UPI AutoPay / Cards, INR GST receipts).'
                    : 'USA Web Checkout via Stripe (Cards / Apple Pay / Google Pay, USD receipts).'}
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setInterval('monthly')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                    interval === 'monthly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setInterval('annual')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                    interval === 'annual' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Annual (2 mo free)
                </button>
              </div>
            </div>

            <div className="mt-5 flex flex-col justify-between gap-6 border-t border-slate-100 pt-5 sm:flex-row sm:items-end">
              <ul className="grid gap-2 text-sm text-slate-700 sm:grid-cols-2">
                {[
                  'Unlimited customers, jobs, quotes & invoices',
                  'Custom PDF branding & business footer',
                  'Up to 10 technician accounts',
                  'Advanced automated reminders & detailed reports',
                ].map((feat) => (
                  <li key={feat} className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-blue-700" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>

              <div className="text-left sm:text-right">
                <p className="tabular-nums text-3xl font-bold text-slate-900">
                  {formatMoney(proPriceMinor, proPricing.currency)}
                  <span className="text-sm font-normal text-slate-500">
                    /{interval === 'annual' ? 'yr' : 'mo'}
                  </span>
                </p>
                <button
                  type="button"
                  disabled={busy || !isOwner}
                  onClick={() => void handleUpgrade()}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <CreditCard className="h-4 w-4" />
                  {busy
                    ? 'Starting Secure Checkout...'
                    : country === 'IN'
                      ? 'Checkout with Razorpay'
                      : 'Checkout with Stripe'}
                </button>
                {!isOwner && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Only the Business Owner can purchase or modify plans.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Billing Event History (Server-Controlled Ledger) */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Billing &amp; Webhook Event History</h2>
          {events.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              No verified subscription payment events recorded yet. All Razorpay, Stripe, and Google
              Play receipts appear here automatically after server verification.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Provider</th>
                    <th className="px-3 py-2">Event</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {events.map((ev) => (
                    <tr key={ev.eventId}>
                      <td className="px-3 py-2 text-slate-600">{ev.receivedAt.slice(0, 10)}</td>
                      <td className="px-3 py-2 capitalize">{ev.provider.replace('_', ' ')}</td>
                      <td className="px-3 py-2 font-mono text-xs">{ev.eventType}</td>
                      <td className="px-3 py-2 capitalize">{ev.status}</td>
                      <td className="tabular-nums px-3 py-2 text-right font-semibold">
                        {formatMoney(ev.amountMinor, ev.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </WorkspaceGate>
  );
}
