'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { updateBusinessSettings } from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function SettingsPage() {
  const { activeBusiness } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [taxId, setTaxId] = useState('');
  const [taxRatePct, setTaxRatePct] = useState('18');
  const [quotationPrefix, setQuotationPrefix] = useState('QT');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [paymentTermsDays, setPaymentTermsDays] = useState(7);
  const [footerNotes, setFooterNotes] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!activeBusiness) return;
    setName(activeBusiness.name);
    setEmail(activeBusiness.email);
    setPhone(activeBusiness.phone);
    setTaxId(activeBusiness.taxSettings.taxId ?? '');
    setTaxRatePct(String(activeBusiness.taxSettings.defaultTaxRateBps / 100));
    setQuotationPrefix(activeBusiness.documentSettings.quotationPrefix);
    setInvoicePrefix(activeBusiness.documentSettings.invoicePrefix);
    setPaymentTermsDays(activeBusiness.documentSettings.paymentTermsDays);
    setFooterNotes(activeBusiness.documentSettings.footerNotes ?? '');
  }, [activeBusiness]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setError(null);
    setStatusMsg(null);
    setSaving(true);
    try {
      await updateBusinessSettings({
        business: activeBusiness,
        name,
        email,
        phone,
        taxId,
        defaultTaxRateBps: Math.round((Number(taxRatePct) || 0) * 100),
        quotationPrefix,
        invoicePrefix,
        paymentTermsDays,
        footerNotes,
      });
      setStatusMsg('Business settings saved to Firestore.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Business Settings"
      subtitle="Update your business profile, GST/Sales Tax ID, invoice prefixes, and PDF footer notes."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tenant ID: <code className="font-mono">{activeBusiness?.businessId}</code> · Country:{' '}
            {activeBusiness?.country} ({activeBusiness?.currency})
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">Business Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Business Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Contact Phone</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                {activeBusiness?.taxSettings.taxLabel ?? 'Tax'} Registration ID (GSTIN / Tax ID)
              </label>
              <input
                value={taxId}
                onChange={(e) => setTaxId(e.target.value)}
                placeholder="Optional"
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Default Tax Rate (%)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="50"
                value={taxRatePct}
                onChange={(e) => setTaxRatePct(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Quotation Prefix</label>
              <input
                value={quotationPrefix}
                onChange={(e) => setQuotationPrefix(e.target.value.toUpperCase())}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Invoice Prefix</label>
              <input
                value={invoicePrefix}
                onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Default Payment Terms (Days)
              </label>
              <input
                type="number"
                min={0}
                max={365}
                value={paymentTermsDays}
                onChange={(e) => setPaymentTermsDays(Number(e.target.value) || 0)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Custom PDF Footer Notes (Active on Pro Plan)
            </label>
            <textarea
              rows={2}
              value={footerNotes}
              onChange={(e) => setFooterNotes(e.target.value)}
              placeholder="Thank you for choosing our HVAC services..."
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {error}
            </div>
          )}
          {statusMsg && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              {statusMsg}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Business Settings'}
            </button>
          </div>
        </form>
      </div>
    </WorkspaceGate>
  );
}
