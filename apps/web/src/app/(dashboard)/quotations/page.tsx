'use client';

import React, { useEffect, useState } from 'react';
import { ArrowRightLeft, Download, Plus, Trash2 } from 'lucide-react';
import type { Customer, Quotation } from '@fieldpro/shared-models';
import { calculateDocumentTotals, formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  convertQuotationToInvoice,
  createQuotation,
  subscribeCustomers,
  subscribeQuotations,
  updateQuotationStatus,
} from '@/lib/fsm-service';
import { downloadQuotationPdf } from '@/lib/pdf-generator';
import { WorkspaceGate } from '@/components/WorkspaceGate';

interface DraftLine {
  id: string;
  description: string;
  quantity: number;
  unitPriceMajor: string;
}

export default function QuotationsPage() {
  const { user, activeBusiness } = useAuth();
  const [quotations, setQuotations] = useState<Quotation[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [customerId, setCustomerId] = useState('');
  const [validDays, setValidDays] = useState(7);
  const [discountMajor, setDiscountMajor] = useState('0');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([
    { id: 'li_1', description: 'On-Site Service & Preventive Maintenance', quantity: 1, unitPriceMajor: '1500' },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeBusiness) return;
    const u1 = subscribeQuotations(activeBusiness.businessId, setQuotations, (e) =>
      setError(e.message),
    );
    const u2 = subscribeCustomers(activeBusiness.businessId, setCustomers);
    return () => {
      u1();
      u2();
    };
  }, [activeBusiness]);

  const defaultTaxRateBps = activeBusiness?.taxSettings.defaultTaxRateBps ?? 1800;

  const previewTotals = activeBusiness
    ? calculateDocumentTotals({
        country: activeBusiness.country,
        lineItems: lines.map((l) => ({
          id: l.id,
          description: l.description || 'Service item',
          quantity: Math.max(1, Number(l.quantity) || 1),
          unitPriceMinor: Math.max(0, Math.round((Number(l.unitPriceMajor) || 0) * 100)),
          taxRateBps: defaultTaxRateBps,
        })),
        discountMinor: Math.max(0, Math.round((Number(discountMajor) || 0) * 100)),
      })
    : null;

  const addLine = () => {
    if (lines.length >= 10) return;
    setLines((prev) => [
      ...prev,
      { id: `li_${Date.now().toString(36)}`, description: '', quantity: 1, unitPriceMajor: '0' },
    ]);
  };

  const handleCreate = async (e: React.FormEvent) => {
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
      const validUntilIso = new Date(Date.now() + validDays * 86_400_000).toISOString();
      await createQuotation({
        business: activeBusiness,
        currentMonthlyQuotations: quotations.length,
        uid: user.uid,
        customer,
        lineItems: lines.map((l) => ({
          id: l.id,
          description: l.description.trim() || 'Field Service',
          quantity: Math.max(1, Number(l.quantity) || 1),
          unitPriceMinor: Math.max(0, Math.round((Number(l.unitPriceMajor) || 0) * 100)),
          taxRateBps: defaultTaxRateBps,
        })),
        discountMinor: Math.max(0, Math.round((Number(discountMajor) || 0) * 100)),
        validUntilIso,
        notes,
      });
      setShowForm(false);
      setNotes('');
      setDiscountMajor('0');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create quotation.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Quotations"
      subtitle="Build itemized service estimates with automatic GST / Sales Tax, PDF downloads, and 1-click Invoice conversion."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Quotations</h1>
            <p className="mt-1 text-sm text-slate-600">
              {quotations.length} quotation(s) · Currency: {activeBusiness?.currency} · Default Tax:{' '}
              {activeBusiness?.taxSettings.taxLabel} ({defaultTaxRateBps / 100}%)
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" />
            {showForm ? 'Close Form' : 'New Quotation'}
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {showForm && activeBusiness && previewTotals && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Create Itemized Quotation</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
              >
                <option value="">Select Customer *</option>
                {customers.map((c) => (
                  <option key={c.customerId} value={c.customerId}>
                    {c.name} ({c.phone})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={90}
                value={validDays}
                onChange={(e) => setValidDays(Number(e.target.value) || 7)}
                placeholder="Valid for (days)"
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 uppercase">
                  Line Items (max 10)
                </span>
                <button
                  type="button"
                  onClick={addLine}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  + Add Line Item
                </button>
              </div>

              {lines.map((line, idx) => (
                <div key={line.id} className="grid gap-2 sm:grid-cols-12">
                  <input
                    required
                    placeholder="Service or part description"
                    value={line.description}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)),
                      )
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-6"
                  />
                  <input
                    type="number"
                    min={1}
                    value={line.quantity}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, quantity: Number(e.target.value) || 1 } : x,
                        ),
                      )
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-2"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={`Unit (${activeBusiness.currency})`}
                    value={line.unitPriceMajor}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, unitPriceMajor: e.target.value } : x,
                        ),
                      )
                    }
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm sm:col-span-3"
                  />
                  <button
                    type="button"
                    disabled={lines.length === 1}
                    onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 disabled:opacity-30 sm:col-span-1"
                    aria-label="Remove line"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="space-y-3">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder={`Discount (${activeBusiness.currency})`}
                  value={discountMajor}
                  onChange={(e) => setDiscountMajor(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Terms or scope notes..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {formatMoney(previewTotals.subtotalMinor, activeBusiness.currency)}
                  </span>
                </div>
                {previewTotals.discountMinor > 0 && (
                  <div className="mt-1 flex justify-between text-slate-600">
                    <span>Discount</span>
                    <span className="tabular-nums">
                      -{formatMoney(previewTotals.discountMinor, activeBusiness.currency)}
                    </span>
                  </div>
                )}
                {previewTotals.taxBreakdown.map((tb) => (
                  <div key={tb.label} className="mt-1 flex justify-between text-slate-600">
                    <span>{tb.label}</span>
                    <span className="tabular-nums">
                      {formatMoney(tb.amountMinor, activeBusiness.currency)}
                    </span>
                  </div>
                ))}
                <div className="mt-2 flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                  <span>Grand Total</span>
                  <span className="tabular-nums">
                    {formatMoney(previewTotals.grandTotalMinor, activeBusiness.currency)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {saving ? 'Creating...' : 'Save Quotation'}
              </button>
            </div>
          </form>
        )}

        {quotations.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No quotations yet. Create your first itemized quote to download a branded PDF.
          </div>
        ) : (
          <div className="space-y-3">
            {quotations.map((q) => (
              <div
                key={q.quotationId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-800">
                      {q.quotationNumber}
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 capitalize">
                      {q.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {q.customerNameSnapshot}
                  </p>
                  <p className="text-xs text-slate-500">
                    {q.lineItems.length} line item(s) · Valid until {q.validUntil.slice(0, 10)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="tabular-nums text-lg font-bold text-slate-900">
                    {formatMoney(q.grandTotalMinor, q.currency)}
                  </span>

                  {activeBusiness && (
                    <button
                      type="button"
                      onClick={() => downloadQuotationPdf(activeBusiness, q)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      PDF
                    </button>
                  )}

                  {q.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => void updateQuotationStatus(q, 'sent')}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800"
                    >
                      Mark Sent
                    </button>
                  )}
                  {(q.status === 'draft' || q.status === 'sent') && (
                    <button
                      type="button"
                      onClick={() => void updateQuotationStatus(q, 'approved')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      Approve
                    </button>
                  )}
                  {q.status === 'approved' && activeBusiness && user && (
                    <button
                      type="button"
                      onClick={() =>
                        void convertQuotationToInvoice({
                          business: activeBusiness,
                          uid: user.uid,
                          quotation: q,
                        }).catch((e) => setError(e instanceof Error ? e.message : 'Conversion failed'))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
                    >
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Convert to Invoice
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
