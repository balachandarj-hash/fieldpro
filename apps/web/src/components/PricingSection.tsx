'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, MapPin } from 'lucide-react';
import {
  DEFAULT_PLAN_CONFIG,
  type PlanDefinition,
  type PlanTier,
} from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useRegion } from '@/lib/region';
import { subscribeRuntimePlanConfig } from '@/lib/subscription-service';

const FREE_FEATURES = [
  '1 user included (Business Owner only)',
  'Up to 25 active customers',
  'Up to 30 service jobs per month',
  'Up to 10 PDF quotations per month',
  'Up to 10 PDF invoices per month',
  'Web + Android offline job sync',
];

const PRO_FEATURES = [
  'Unlimited users (Company Admins, Normal Users & Field Technicians)',
  'Unlimited customers (fair-use policy)',
  'Unlimited service jobs, quotes & invoices',
  'Custom business logo & branded PDFs',
  'Automated AMC & follow-up reminders',
  'Detailed revenue & technician reports',
  'Extended 365-day cloud backup retention',
  'One subscription unlocks Web + Android',
];

export function PricingSection() {
  const { country, detectedCountryName, currency, currencySymbol, paymentProvider, t } =
    useRegion();
  const [plans, setPlans] = useState<Record<PlanTier, PlanDefinition>>(DEFAULT_PLAN_CONFIG);
  const [interval, setInterval] = useState<'monthly' | 'annual'>('monthly');

  useEffect(() => {
    try {
      return subscribeRuntimePlanConfig(setPlans);
    } catch {
      return undefined;
    }
  }, []);

  const proPricing = plans.pro.pricing[country];
  const freePricing = plans.free.pricing[country];
  const proAmount = interval === 'monthly' ? proPricing.monthlyMinor : proPricing.annualMinor;

  return (
    <section
      className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8"
      aria-labelledby="pricing-heading"
    >
      <div className="mx-auto max-w-2xl text-center">
        <h2
          id="pricing-heading"
          className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
        >
          {t.pricing.heading}
        </h2>
        <p className="mt-3 text-base text-slate-600">{t.pricing.subheading}</p>

        <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-blue-700" />
          <span>
            Regional plans for {detectedCountryName} ({currency} {currencySymbol})
          </span>
        </p>

        <div className="mt-5 flex justify-center">
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              id="billing-monthly"
              onClick={() => setInterval('monthly')}
              className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                interval === 'monthly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pricing.monthly}
            </button>
            <button
              type="button"
              id="billing-annual"
              onClick={() => setInterval('annual')}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                interval === 'annual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.pricing.annual}
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800">
                {t.pricing.saveNote}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{plans.free.displayName}</h3>
              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                Solo Technicians
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{plans.free.tagline}</p>
            <div className="mt-6 flex items-baseline gap-1">
              <span className="tabular-nums text-4xl font-bold tracking-tight text-slate-900">
                {formatMoney(freePricing.monthlyMinor, freePricing.currency)}
              </span>
              <span className="text-sm text-slate-500">/ forever</span>
            </div>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {FREE_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link
            href="/register"
            id="pricing-free-cta"
            className="mt-8 block w-full rounded-xl border border-slate-300 bg-white py-3 text-center text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50"
          >
            {t.pricing.freeCta}
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border-2 border-blue-700 bg-white p-8 shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-bold text-slate-900">{plans.pro.displayName}</h3>
              <span className="rounded-md bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">
                Growing Businesses
              </span>
            </div>
            <p className="mt-2 text-sm text-slate-600">{plans.pro.tagline}</p>
            <div className="mt-6 flex items-baseline gap-1.5">
              <span className="tabular-nums text-4xl font-bold tracking-tight text-slate-900">
                {formatMoney(proAmount, proPricing.currency)}
              </span>
              <span className="text-sm text-slate-500">
                / {interval === 'monthly' ? 'month' : 'year'}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {paymentProvider === 'razorpay'
                ? 'Secure checkout via Razorpay (UPI AutoPay / Cards) on Web or Google Play on Android.'
                : 'Secure checkout via Stripe (Cards / Apple Pay) on Web or Google Play Billing on Android.'}
            </p>
            <ul className="mt-6 space-y-3 text-sm text-slate-700">
              {PRO_FEATURES.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <Link
            href="/register?plan=pro"
            id="pricing-pro-cta"
            className="mt-8 block w-full rounded-xl bg-blue-700 py-3 text-center text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800"
          >
            {t.pricing.proCta}
          </Link>
        </div>
      </div>
    </section>
  );
}
