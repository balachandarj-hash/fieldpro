'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  DEFAULT_PLAN_CONFIG,
  type Customer,
  type CustomerPayment,
  type Invoice,
  type Quotation,
  type ServiceJob,
} from '@fieldpro/shared-models';
import { evaluateQuota, formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  subscribeCustomers,
  subscribeInvoices,
  subscribeJobs,
  subscribePayments,
  subscribeQuotations,
} from '@/lib/fsm-service';

export default function DashboardPage() {
  const { user, activeBusiness, membership, loading, signInWithGoogle } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [jobs, setJobs] = useState<ServiceJob[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);

  useEffect(() => {
    if (!activeBusiness || !user) {
      setCustomers([]);
      setJobs([]);
      setQuotations([]);
      setInvoices([]);
      setPayments([]);
      return;
    }
    const u1 = subscribeCustomers(activeBusiness.businessId, setCustomers);
    const u2 = subscribeJobs(activeBusiness.businessId, membership?.role, user.uid, setJobs);
    const u3 = subscribeQuotations(activeBusiness.businessId, setQuotations);
    const u4 = subscribeInvoices(activeBusiness.businessId, setInvoices);
    const u5 = subscribePayments(activeBusiness.businessId, setPayments);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
    };
  }, [activeBusiness, membership?.role, user]);

  const entitlements = activeBusiness?.entitlements ?? {
    ...DEFAULT_PLAN_CONFIG.free.entitlements,
    status: 'active' as const,
  };
  const liveUsage = {
    periodKey: activeBusiness?.usage.periodKey ?? '2026-12',
    totalCustomers: customers.length,
    monthlyJobs: jobs.length,
    monthlyQuotations: quotations.length,
    monthlyInvoices: invoices.length,
    activeTechnicians: activeBusiness?.usage.activeTechnicians ?? 1,
  };

  const quotaCards = [
    { label: 'Customers', check: evaluateQuota('customers', entitlements, liveUsage) },
    { label: 'Monthly Jobs', check: evaluateQuota('monthly_jobs', entitlements, liveUsage) },
    {
      label: 'Monthly Quotations',
      check: evaluateQuota('monthly_quotations', entitlements, liveUsage),
    },
    {
      label: 'Monthly Invoices',
      check: evaluateQuota('monthly_invoices', entitlements, liveUsage),
    },
  ];

  const currency = activeBusiness?.currency ?? 'INR';
  const collectedMinor = payments.reduce((sum, p) => sum + p.amountMinor, 0);
  const unpaidMinor = invoices.reduce((sum, i) => sum + i.amountDueMinor, 0);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {activeBusiness ? activeBusiness.name : 'Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeBusiness
              ? `${activeBusiness.country} (${currency}) • ${activeBusiness.taxSettings.taxLabel} (${activeBusiness.taxSettings.defaultTaxRateBps / 100}%) • Collected: ${formatMoney(collectedMinor, currency)} • Due: ${formatMoney(unpaidMinor, currency)}`
              : 'Real-time overview of today’s service jobs, pending quotes, invoices, and plan usage.'}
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

      {/* Live Quota Cards */}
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
              {entitlements.planId === 'pro' ? 'Pro entitlement active' : 'Free plan quota'}
            </p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Recent Service Jobs</h2>
            <Link href="/jobs" className="text-xs font-semibold text-blue-700 hover:underline">
              View all →
            </Link>
          </div>

          {jobs.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              {activeBusiness
                ? 'No service jobs scheduled yet. Add a customer and schedule your first service job.'
                : 'Sign in and complete onboarding to start scheduling live service jobs.'}
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {jobs.slice(0, 5).map((job) => (
                <div key={job.jobId} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{job.title}</p>
                    <p className="text-xs text-slate-500">
                      {job.jobNumber} · {job.customerNameSnapshot} ·{' '}
                      {new Date(job.scheduledStartAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 capitalize">
                    {job.status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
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
                className={`h-2 w-2 rounded-full ${customers.length > 0 ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Add your first customer
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${jobs.length > 0 ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Schedule your first service job
            </li>
            <li className="flex items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${quotations.length > 0 ? 'bg-emerald-600' : 'bg-slate-300'}`}
              />
              Generate your first PDF quotation
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
