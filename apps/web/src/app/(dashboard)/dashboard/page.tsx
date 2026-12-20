'use client';

import React from 'react';
import Link from 'next/link';
import { DEFAULT_PLAN_CONFIG } from '@fieldpro/shared-models';
import { evaluateQuota } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';

export default function DashboardPage() {
  const { user, activeBusiness, membership, loading, signInWithGoogle } = useAuth();

  const entitlements = activeBusiness?.entitlements ?? {
    ...DEFAULT_PLAN_CONFIG.free.entitlements,
    status: 'active' as const,
  };
  const usage = activeBusiness?.usage ?? {
    periodKey: '2026-12',
    totalCustomers: 0,
    monthlyJobs: 0,
    monthlyQuotations: 0,
    monthlyInvoices: 0,
    activeTechnicians: 1,
  };

  const quotaCards = [
    { label: 'Customers', check: evaluateQuota('customers', entitlements, usage) },
    { label: 'Monthly Jobs', check: evaluateQuota('monthly_jobs', entitlements, usage) },
    {
      label: 'Monthly Quotations',
      check: evaluateQuota('monthly_quotations', entitlements, usage),
    },
    {
      label: 'Monthly Invoices',
      check: evaluateQuota('monthly_invoices', entitlements, usage),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {activeBusiness ? activeBusiness.name : 'Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeBusiness
              ? `${activeBusiness.country} (${activeBusiness.currency}) • ${activeBusiness.taxSettings.taxLabel} (${activeBusiness.taxSettings.defaultTaxRateBps / 100}%) • Role: ${membership?.role ?? 'member'}`
              : 'Real-time overview of today’s HVAC jobs, pending quotes, invoices, and plan usage.'}
          </p>
        </div>
        {!user ? (
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Sign in with Google
          </button>
        ) : !activeBusiness ? (
          <Link
            href="/onboarding"
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Complete Business Onboarding
          </Link>
        ) : (
          <Link
            href="/jobs"
            className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            + Schedule Service Job
          </Link>
        )}
      </div>

      {loading && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-500">
          Syncing live workspace from Cloud Firestore (<code>fieldpro-db</code>)...
        </div>
      )}

      {/* Live Quota Rule Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quotaCards.map(({ label, check }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">{label}</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {check.current}{' '}
              <span className="text-sm font-medium text-slate-400">/ {check.limit}</span>
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full ${check.isNearLimit ? 'bg-amber-600' : 'bg-blue-700'}`}
                style={{ width: `${check.usagePercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {entitlements.planId === 'pro' ? 'Pro entitlement active' : 'Free plan server quota'}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Today&apos;s Service Schedule</h2>
          <p className="mt-2 text-sm text-slate-600">
            {activeBusiness
              ? `Connected to multi-tenant workspace ${activeBusiness.businessId}. Phase 4 wires live Customers, Jobs, Quotations, and Invoices CRUD.`
              : 'Sign in and finish the 5-minute Business Onboarding Wizard to activate your live multi-tenant Firestore workspace.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/customers"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Customers →
            </Link>
            <Link
              href="/jobs"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Service Jobs →
            </Link>
            <Link
              href="/quotations"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Quotations →
            </Link>
            <Link
              href="/invoices"
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Invoices →
            </Link>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Interactive Setup Checklist</h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-700">
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${user ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Sign in with Google or Email
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${activeBusiness ? 'bg-emerald-600' : 'bg-blue-700'}`}
              />
              Complete business onboarding
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${usage.totalCustomers > 0 ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Add your first HVAC customer
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${usage.monthlyQuotations > 0 ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Send your first PDF quotation
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
