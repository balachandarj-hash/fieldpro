import React from 'react';
import Link from 'next/link';
import { DEFAULT_PLAN_CONFIG } from '@fieldpro/shared-models';
import { evaluateQuota } from '@fieldpro/business-rules';

export default function DashboardPage() {
  const freeEntitlements = { ...DEFAULT_PLAN_CONFIG.free.entitlements, status: 'active' as const };
  const sampleZeroUsage = {
    periodKey: '2026-12',
    totalCustomers: 0,
    monthlyJobs: 0,
    monthlyQuotations: 0,
    monthlyInvoices: 0,
    activeTechnicians: 1,
  };

  const quotaCards = [
    { label: 'Customers', check: evaluateQuota('customers', freeEntitlements, sampleZeroUsage) },
    { label: 'Monthly Jobs', check: evaluateQuota('monthly_jobs', freeEntitlements, sampleZeroUsage) },
    {
      label: 'Monthly Quotations',
      check: evaluateQuota('monthly_quotations', freeEntitlements, sampleZeroUsage),
    },
    {
      label: 'Monthly Invoices',
      check: evaluateQuota('monthly_invoices', freeEntitlements, sampleZeroUsage),
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time overview of today&apos;s HVAC jobs, pending quotes, invoices, and plan usage.
          </p>
        </div>
        <Link
          href="/onboarding"
          className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
        >
          Run Setup Wizard
        </Link>
      </div>

      {/* Live Quota Rule Cards (powered by @fieldpro/business-rules) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {quotaCards.map(({ label, check }) => (
          <div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">{label}</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {check.current}{' '}
              <span className="text-sm font-medium text-slate-400">/ {check.limit}</span>
            </p>
            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
              <div className="h-full bg-blue-700" style={{ width: `${check.usagePercent}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-500">Free plan server quota rule active</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <h2 className="text-base font-bold text-slate-900">Today&apos;s Service Schedule</h2>
          <p className="mt-2 text-sm text-slate-600">
            Connect Firebase Auth &amp; Firestore in Phase 3 and Service Jobs in Phase 4 to view
            live jobs synced with your technicians&apos; Android devices.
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
              <span className="h-2 w-2 rounded-full bg-blue-700" /> Complete business profile
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" /> Add your first HVAC customer
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" /> Schedule a service job
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-slate-300" /> Send your first PDF quotation
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
