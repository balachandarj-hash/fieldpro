'use client';

import React, { useEffect, useState } from 'react';
import { CreditCard, Download, Plus } from 'lucide-react';
import type { Customer, CustomerPaymentMethod, Invoice } from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  createInvoice,
  recordInvoicePayment,
  subscribeCustomers,
  subscribeInvoices,
} from '@/lib/fsm-service';
import { downloadInvoicePdf } from '@/lib/pdf-generator';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function InvoicesPage() {
  const { user, activeBusiness } = useAuth();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create invoice state
  const [customerId, setCustomerId] = useState('');
  const [itemDescription, setItemDescription] = useState('HVAC Repair & Gas Top-Up');
  const [itemAmountMajor, setItemAmountMajor] = useState('2500');
  const [dueDays, setDueDays] = useState(7);

  // Record payment state
  const [payAmountMajor, setPayAmountMajor] = useState('');
  const [payMethod, setPayMethod] = useState<CustomerPaymentMethod>('upi');
  const [payRef, setPayRef] = useState('');

  useEffect(() => {
    if (!activeBusiness) return;
    const u1 = subscribeInvoices(activeBusiness.businessId, setInvoices, (e) =>
      setError(e.message),
    );
    const u2 = subscribeCustomers(activeBusiness.businessId, setCustomers);
    return () => {
      u1();
      u2();
    };
  }, [activeBusiness]);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const customer = customers.find((c) => c.customerId === customerId);
    if (!customer) {
      setError('Select a customer first.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await createInvoice({
        business: activeBusiness,
        currentMonthlyInvoices: invoices.length,
        uid: user.uid,
        customer,
        lineItems: [
          {
            id: 'li_1',
            description: itemDescription.trim() || 'HVAC Service',
            quantity: 1,
            unitPriceMinor: Math.max(0, Math.round((Number(itemAmountMajor) || 0) * 100)),
            taxRateBps: activeBusiness.taxSettings.defaultTaxRateBps,
          },
        ],
        dueAtIso: new Date(Date.now() + dueDays * 86_400_000).toISOString(),
      });
      setShowCreate(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create invoice.');
    } finally {
      setSaving(false);
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInvoice || !user) return;
    setError(null);
    setSaving(true);
    try {
      const amountMinor = Math.round((Number(payAmountMajor) || 0) * 100);
      await recordInvoicePayment({
        invoice: payingInvoice,
        uid: user.uid,
        amountMinor,
        method: payMethod,
        referenceNumber: payRef,
      });
      setPayingInvoice(null);
      setPayRef('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment recording failed.');
    } finally {
      setSaving(false);
    }
  };

  const totalDueMinor = invoices.reduce((sum, inv) => sum + inv.amountDueMinor, 0);

  return (
    <WorkspaceGate
      title="Invoices"
      subtitle="Issue tax-ready PDF invoices, track balances due, and record UPI/Cash/Card/Bank payments."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Invoices</h1>
            <p className="mt-1 text-sm text-slate-600">
              {invoices.length} invoice(s) · Outstanding Receivable:{' '}
              <strong className="tabular-nums text-slate-900">
                {activeBusiness ? formatMoney(totalDueMinor, activeBusiness.currency) : '0'}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {showCreate ? 'Close Form' : 'New Invoice'}
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {showCreate && activeBusiness && (
          <form
            onSubmit={handleCreateInvoice}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Quick Tax Invoice</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Select Customer *</option>
                {customers.map((c) => (
                  <option key={c.customerId} value={c.customerId}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Service Description *"
                value={itemDescription}
                onChange={(e) => setItemDescription(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="1"
                required
                placeholder={`Pre-tax Amount (${activeBusiness.currency})`}
                value={itemAmountMajor}
                onChange={(e) => setItemAmountMajor(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                min={0}
                max={180}
                value={dueDays}
                onChange={(e) => setDueDays(Number(e.target.value) || 7)}
                placeholder="Due in (days)"
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {saving ? 'Issuing...' : 'Issue Invoice'}
              </button>
            </div>
          </form>
        )}

        {payingInvoice && (
          <form
            onSubmit={handleRecordPayment}
            className="rounded-2xl border-2 border-blue-700 bg-white p-6 shadow-md"
          >
            <h2 className="text-base font-bold text-slate-900">
              Record Payment for {payingInvoice.invoiceNumber} ({payingInvoice.customerNameSnapshot})
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Remaining balance due:{' '}
              <strong>{formatMoney(payingInvoice.amountDueMinor, payingInvoice.currency)}</strong>
            </p>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={payAmountMajor}
                onChange={(e) => setPayAmountMajor(e.target.value)}
                placeholder={`Amount (${payingInvoice.currency})`}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as CustomerPaymentMethod)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="cash">Cash</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
                <option value="check">Check</option>
                <option value="other">Other</option>
              </select>
              <input
                placeholder="Reference / UTR / Check # (optional)"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayingInvoice(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-emerald-600 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                {saving ? 'Recording...' : 'Confirm Payment'}
              </button>
            </div>
          </form>
        )}

        {invoices.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No invoices yet. Issue one above or convert an approved quotation in one click.
          </div>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div
                key={inv.invoiceId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {inv.invoiceNumber}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${
                        inv.status === 'paid'
                          ? 'bg-emerald-50 text-emerald-700'
                          : inv.status === 'overdue'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {inv.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {inv.customerNameSnapshot}
                  </p>
                  <p className="text-xs text-slate-500">
                    Due {inv.dueAt.slice(0, 10)} · Paid{' '}
                    {formatMoney(inv.amountPaidMinor, inv.currency)} · Due{' '}
                    {formatMoney(inv.amountDueMinor, inv.currency)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="tabular-nums text-lg font-bold text-slate-900">
                    {formatMoney(inv.grandTotalMinor, inv.currency)}
                  </span>

                  {activeBusiness && (
                    <button
                      type="button"
                      onClick={() => downloadInvoicePdf(activeBusiness, inv)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  )}

                  {inv.amountDueMinor > 0 && inv.status !== 'void' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayingInvoice(inv);
                        setPayAmountMajor((inv.amountDueMinor / 100).toFixed(2));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </WorkspaceGate>
  );
}
