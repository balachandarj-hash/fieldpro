'use client';

import React, { useEffect, useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import {
  BUSINESS_CATEGORY_OPTIONS,
  getTradeProfile,
  type BusinessCategory,
} from '@fieldpro/shared-models';
import { useAuth } from '@/lib/auth';
import { updateBusinessSettings } from '@/lib/fsm-service';
import {
  exportWorkspaceDataJson,
  requestWorkspaceDeletionClient,
} from '@/lib/compliance-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function SettingsPage() {
  const { activeBusiness, membership } = useAuth();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('general_maintenance');
  const [servicesText, setServicesText] = useState('');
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
  const [exporting, setExporting] = useState(false);
  const [deletePhrase, setDeletePhrase] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [complianceMsg, setComplianceMsg] = useState<string | null>(null);
  const [complianceErr, setComplianceErr] = useState<string | null>(null);

  useEffect(() => {
    if (!activeBusiness) return;
    setName(activeBusiness.name);
    setCategory(activeBusiness.category);
    setServicesText(activeBusiness.servicesOffered.join(', '));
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
      const parsedServices = Array.from(
        new Set(
          servicesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ),
      ).slice(0, 8);
      await updateBusinessSettings({
        business: activeBusiness,
        name,
        category,
        servicesOffered:
          parsedServices.length > 0
            ? parsedServices
            : getTradeProfile(category).defaultServices.slice(0, 3),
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
      subtitle="Update your business trade, services offered, GST/Sales Tax ID, invoice prefixes, and PDF footer notes."
    >
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Business Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Tenant ID: <code className="font-mono">{activeBusiness?.businessId}</code> · Trade:{' '}
            {getTradeProfile(activeBusiness?.category).label} · Country: {activeBusiness?.country} (
            {activeBusiness?.currency})
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Business Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Field Service Industry / Trade
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const next = e.target.value as BusinessCategory;
                  setCategory(next);
                  setServicesText(getTradeProfile(next).defaultServices.slice(0, 4).join(', '));
                }}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Services Offered (comma-separated, up to 8)
              </label>
              <input
                value={servicesText}
                onChange={(e) => setServicesText(e.target.value)}
                placeholder={getTradeProfile(category).defaultServices.slice(0, 3).join(', ')}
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
              placeholder="Thank you for choosing our field service team..."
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

        {/* Privacy, Data Portability & Workspace Deletion (DPDP / CCPA) */}
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Data Portability & Privacy Controls (DPDP / CCPA)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Download a full JSON archive of your workspace records at any time, or initiate an
              audited workspace deletion request with a 14-day recovery window.
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-xl bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-900">Export All Workspace Data</p>
              <p className="text-xs text-slate-500">
                Includes business profile, customers, technicians, jobs, quotations, invoices,
                payments, and reminders in JSON format.
              </p>
            </div>
            <button
              type="button"
              disabled={exporting || !activeBusiness}
              onClick={async () => {
                if (!activeBusiness) return;
                setExporting(true);
                setComplianceErr(null);
                setComplianceMsg(null);
                try {
                  const bundle = await exportWorkspaceDataJson(activeBusiness);
                  setComplianceMsg(
                    `Exported ${bundle.collections.customers.length} customers, ${bundle.collections.jobs.length} jobs, and ${bundle.collections.invoices.length} invoices to JSON.`,
                  );
                } catch (err) {
                  setComplianceErr(err instanceof Error ? err.message : 'Export failed.');
                } finally {
                  setExporting(false);
                }
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Download JSON Export'}
            </button>
          </div>

          {membership?.role === 'business_owner' && activeBusiness && (
            <div className="space-y-3 rounded-xl border border-red-200 bg-red-50/40 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-red-800">
                <Trash2 className="h-4 w-4" />
                Request Workspace Deletion
              </div>
              <p className="text-xs text-red-700">
                Transitions this workspace to <code className="font-mono">pending_deletion</code>,
                stops new operational writes, schedules active subscriptions to cancel at period
                end, and purges operational data after 14 days (statutory GST/tax receipts retained
                as required by law).
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  value={deletePhrase}
                  onChange={(e) => setDeletePhrase(e.target.value)}
                  placeholder={`Type: DELETE ${activeBusiness.businessId}`}
                  className="rounded-xl border border-red-300 bg-white px-3 py-2 font-mono text-xs"
                />
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Optional reason..."
                  className="rounded-xl border border-red-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <button
                type="button"
                disabled={deleting || deletePhrase.trim() !== `DELETE ${activeBusiness.businessId}`}
                onClick={async () => {
                  setDeleting(true);
                  setComplianceErr(null);
                  setComplianceMsg(null);
                  try {
                    const receipt = await requestWorkspaceDeletionClient({
                      businessId: activeBusiness.businessId,
                      confirmationPhrase: deletePhrase,
                      reason: deleteReason,
                    });
                    setComplianceMsg(
                      `Deletion scheduled for ${new Date(receipt.scheduledPurgeAt).toLocaleDateString()} (Audit ID: ${receipt.auditLogId}).`,
                    );
                    setDeletePhrase('');
                  } catch (err) {
                    setComplianceErr(
                      err instanceof Error
                        ? `Deletion requires deployed Cloud Functions (requestWorkspaceDeletion): ${err.message}`
                        : 'Deletion request failed.',
                    );
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {deleting ? 'Submitting Request...' : 'Confirm Workspace Deletion Request'}
              </button>
            </div>
          )}

          {complianceErr && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {complianceErr}
            </div>
          )}
          {complianceMsg && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              {complianceMsg}
            </div>
          )}
        </section>
      </div>
    </WorkspaceGate>
  );
}
