'use client';

import React, { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type { CustomerPayment } from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import { subscribePayments } from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function PaymentsPage() {
  const { activeBusiness } = useAuth();
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [methodFilter, setMethodFilter] = useState<string>('all');

  useEffect(() => {
    if (!activeBusiness) return;
    return subscribePayments(activeBusiness.businessId, setPayments);
  }, [activeBusiness]);

  const filtered =
    methodFilter === 'all' ? payments : payments.filter((p) => p.method === methodFilter);
  const totalCollectedMinor = filtered.reduce((sum, p) => sum + p.amountMinor, 0);

  const exportCsv = () => {
    const header = 'paymentId,invoiceId,method,amountMinor,currency,referenceNumber,paidAt\n';
    const rows = filtered
      .map(
        (p) =>
          `${p.paymentId},${p.invoiceId},${p.method},${p.amountMinor},${p.currency},"${(p.referenceNumber ?? '').replace(/"/g, '""')}",${p.paidAt}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fieldpro-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <WorkspaceGate
      title="Customer Payments"
      subtitle="Immutable ledger of Cash, UPI, Bank Transfer, Card, and Check payments recorded against customer invoices."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customer Payments</h1>
            <p className="mt-1 text-sm text-slate-600">
              Total Collected:{' '}
              <strong className="tabular-nums text-emerald-700">
                {activeBusiness ? formatMoney(totalCollectedMinor, activeBusiness.currency) : '0'}
              </strong>{' '}
              across {filtered.length} payment(s)
            </p>
          </div>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {['all', 'upi', 'cash', 'bank_transfer', 'card', 'check'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold uppercase ${
                methodFilter === m
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {m.replace('_', ' ')}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No customer payments recorded yet. Open an invoice and click <strong>Record Payment</strong>.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Invoice ID</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((p) => (
                  <tr key={p.paymentId}>
                    <td className="px-4 py-3 text-slate-600">{p.paidAt.slice(0, 10)}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-800">{p.invoiceId}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold text-slate-700">
                      {p.method.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{p.referenceNumber || '—'}</td>
                    <td className="tabular-nums px-4 py-3 text-right font-bold text-emerald-700">
                      {formatMoney(p.amountMinor, p.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </WorkspaceGate>
  );
}
