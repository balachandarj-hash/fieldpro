'use client';

import React, { useEffect, useState } from 'react';
import type { CustomerPayment, Invoice, Quotation, ServiceJob } from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  subscribeInvoices,
  subscribeJobs,
  subscribePayments,
  subscribeQuotations,
} from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function ReportsPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [jobs, setJobs] = useState<ServiceJob[]>([]);
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<CustomerPayment[]>([]);

  useEffect(() => {
    if (!activeBusiness || !user) return;
    const u1 = subscribeJobs(activeBusiness.businessId, membership?.role, user.uid, setJobs);
    const u2 = subscribeQuotations(activeBusiness.businessId, setQuotations);
    const u3 = subscribeInvoices(activeBusiness.businessId, setInvoices);
    const u4 = subscribePayments(activeBusiness.businessId, setPayments);
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, [activeBusiness, membership?.role, user]);

  const currency = activeBusiness?.currency ?? 'INR';
  const collectedMinor = payments.reduce((sum, p) => sum + p.amountMinor, 0);
  const unpaidMinor = invoices.reduce((sum, inv) => sum + inv.amountDueMinor, 0);
  const completedJobs = jobs.filter((j) => j.status === 'completed').length;
  const convertedQuotes = quotations.filter((q) => q.status === 'converted').length;
  const quoteConversionRate =
    quotations.length > 0 ? Math.round((convertedQuotes / quotations.length) * 100) : 0;

  const jobsByCategory = jobs.reduce<Record<string, number>>((acc, j) => {
    acc[j.serviceCategory] = (acc[j.serviceCategory] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <WorkspaceGate
      title="Business Reports"
      subtitle="Live operational and revenue metrics computed directly from your Firestore workspace."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Reports &amp; Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Live revenue, unpaid balances, job completion, and quotation conversion in {currency}.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">Collected Revenue</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-emerald-700">
              {formatMoney(collectedMinor, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{payments.length} payment(s)</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">Outstanding Balance</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-amber-700">
              {formatMoney(unpaidMinor, currency)}
            </p>
            <p className="mt-1 text-xs text-slate-500">{invoices.length} total invoice(s)</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">Jobs Completed</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
              {completedJobs} <span className="text-sm font-normal text-slate-400">/ {jobs.length}</span>
            </p>
            <p className="mt-1 text-xs text-slate-500">All-time workspace jobs</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <p className="text-xs font-semibold text-slate-500 uppercase">Quote Conversion</p>
            <p className="tabular-nums mt-2 text-2xl font-bold text-blue-700">
              {quoteConversionRate}%
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {convertedQuotes} converted of {quotations.length}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Jobs by Service Category</h2>
          {Object.keys(jobsByCategory).length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              Create service jobs to see category distribution here.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {Object.entries(jobsByCategory).map(([cat, count]) => {
                const pct = Math.round((count / Math.max(1, jobs.length)) * 100);
                return (
                  <div key={cat}>
                    <div className="flex justify-between text-xs font-semibold text-slate-700">
                      <span>{cat}</span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full bg-blue-700" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </WorkspaceGate>
  );
}
