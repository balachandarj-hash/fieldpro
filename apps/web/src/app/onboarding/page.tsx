'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  BUSINESS_CATEGORY_OPTIONS,
  getTradeProfile,
  type BusinessCategory,
} from '@fieldpro/shared-models';
import { defaultTaxProfileForCountry } from '@fieldpro/business-rules';
import { onboardingPayloadSchema } from '@fieldpro/validation';
import { BrandLogo } from '@/components/BrandLogo';
import { useAuth } from '@/lib/auth';
import { useRegion } from '@/lib/region';
import { completeWorkspaceOnboarding } from '@/lib/onboarding';

export default function OnboardingPage() {
  const router = useRouter();
  const { user, signInWithGoogle, resendVerificationEmail, standaloneFallbackUrl } = useAuth();
  const {
    country,
    detectedCountryName,
    currency,
    currencySymbol,
    taxLabel,
    detectedTimezone,
  } = useRegion();

  const [step, setStep] = useState(1);
  const [businessName, setBusinessName] = useState('');
  const [category, setCategory] = useState<BusinessCategory>('hvac');
  const [businessEmail, setBusinessEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [technicianCount, setTechnicianCount] = useState(1);
  const [servicesOffered, setServicesOffered] = useState<string[]>(() =>
    getTradeProfile('hvac').defaultServices.slice(0, 2),
  );
  const [customService, setCustomService] = useState('');
  const [quotationPrefix, setQuotationPrefix] = useState('QT');
  const [invoicePrefix, setInvoicePrefix] = useState('INV');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const tradeProfile = getTradeProfile(category);
  const taxProfile = defaultTaxProfileForCountry(country);

  const handleCategoryChange = (nextCategory: BusinessCategory) => {
    setCategory(nextCategory);
    setServicesOffered(getTradeProfile(nextCategory).defaultServices.slice(0, 2));
  };

  const toggleService = (service: string) => {
    setServicesOffered((prev) => {
      if (prev.includes(service)) {
        return prev.filter((s) => s !== service);
      }
      if (prev.length >= 8) {
        return prev;
      }
      return [...prev, service];
    });
  };

  const addCustomService = () => {
    const trimmed = customService.trim().slice(0, 60);
    if (!trimmed) return;
    setServicesOffered((prev) =>
      prev.includes(trimmed) || prev.length >= 8 ? prev : [...prev, trimmed],
    );
    setCustomService('');
  };

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    const parsed = onboardingPayloadSchema.safeParse({
      businessName,
      category,
      country,
      currency,
      timezone: detectedTimezone || (country === 'IN' ? 'Asia/Kolkata' : 'America/New_York'),
      businessEmail: businessEmail || user?.email || '',
      contactNumber,
      address: {
        line1,
        city,
        state: stateRegion,
        postalCode,
        country,
      },
      technicianCount,
      servicesOffered,
      quotationPrefix,
      invoicePrefix,
    });

    if (!parsed.success) {
      setValidationError(parsed.error.issues[0]?.message ?? 'Please review all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      let currentUser = user;
      if (!currentUser) {
        currentUser = await signInWithGoogle();
      }
      if (!currentUser) {
        setValidationError('Please sign in with Google or Email to provision your workspace.');
        return;
      }
      if (!currentUser.emailVerified) {
        await currentUser.reload();
        await currentUser.getIdToken(true);
      }
      if (!currentUser.emailVerified) {
        setValidationError(
          'Please click the verification link sent to your email first, then click "I\'ve Verified" or Launch Workspace again.',
        );
        return;
      }

      await completeWorkspaceOnboarding(currentUser, parsed.data);
      router.push('/dashboard');
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to provision business workspace.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!user) return;
    setValidationError(null);
    try {
      await user.reload();
      await user.getIdToken(true);
      if (user.emailVerified) {
        router.refresh();
      } else {
        setValidationError('Email is still unverified. Please click the link in your inbox and try again.');
      }
    } catch (err) {
      setValidationError(err instanceof Error ? err.message : 'Could not refresh verification status.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BrandLogo />
          </Link>
          <span className="text-xs font-semibold text-slate-500">Step {step} of 4</span>
        </div>

        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-blue-700 transition-all"
            style={{ width: `${(step / 4) * 100}%` }}
          />
        </div>

        {!user && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
            <span>Sign in to save your multi-tenant business workspace to Firestore.</span>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800"
            >
              Sign in with Google
            </button>
          </div>
        )}

        {user && !user.emailVerified && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>Verify your email ({user.email}) before provisioning your business.</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCheckVerification()}
                className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
              >
                I&apos;ve Verified
              </button>
              <button
                type="button"
                onClick={() => void resendVerificationEmail()}
                className="rounded-lg border border-amber-400 bg-white px-3 py-1.5 font-semibold text-amber-900"
              >
                Resend Email
              </button>
            </div>
          </div>
        )}

        {standaloneFallbackUrl && (
          <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            Embedded preview blocked popup sign-in.{' '}
            <a
              href={standaloneFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline"
            >
              Open in Browser to Sign In
            </a>
          </div>
        )}

        <form
          onSubmit={handleComplete}
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
        >
          {step === 1 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-slate-900">Tell us about your business</h1>
              <p className="text-sm text-slate-600">
                Works for HVAC, Plumbing, Electrical, Solar, Appliance Repair, Maintenance, and any
                field service team. We&apos;ll configure {currency}, {taxLabel}, and tailored
                templates for {detectedCountryName} automatically.
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Business Name</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  placeholder={tradeProfile.exampleBusinessName}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Field Service Industry / Trade
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as BusinessCategory)}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  >
                    {BUSINESS_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Detected Region &amp; Currency
                  </label>
                  <div className="mt-1 flex h-[42px] items-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-800">
                    {detectedCountryName} ({currency} {currencySymbol} · {taxLabel})
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-slate-900">Contact &amp; business address</h1>
              <p className="text-sm text-slate-600">
                Appears automatically on your customer PDF quotations and invoices.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Business Email
                  </label>
                  <input
                    type="email"
                    required
                    value={businessEmail}
                    onChange={(e) => setBusinessEmail(e.target.value)}
                    placeholder={user?.email ?? 'billing@yourcompany.com'}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder={country === 'IN' ? '+91 98400 12345' : '+1 (512) 555-0199'}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">Street Address</label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={country === 'IN' ? 'PIN Code' : 'ZIP Code'}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-slate-900">Team size &amp; services offered</h1>
              <p className="text-sm text-slate-600">
                Suggested services for <strong>{tradeProfile.label}</strong> (pick or add up to 8):
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Number of Technicians
                </label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={technicianCount}
                  onChange={(e) => setTechnicianCount(Number(e.target.value) || 1)}
                  className="mt-1 block w-36 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-700">
                  Services Offered ({servicesOffered.length}/8 selected)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Array.from(new Set([...tradeProfile.defaultServices, ...servicesOffered])).map(
                    (svc) => {
                      const selected = servicesOffered.includes(svc);
                      return (
                        <button
                          key={svc}
                          type="button"
                          onClick={() => toggleService(svc)}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            selected
                              ? 'border-blue-700 bg-blue-50 text-blue-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {selected ? '✓ ' : ''}
                          {svc}
                        </button>
                      );
                    },
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={customService}
                    onChange={(e) => setCustomService(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addCustomService();
                      }
                    }}
                    placeholder="Add a custom service (e.g. Pump Overhaul, Fire Alarm Check)..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addCustomService}
                    disabled={servicesOffered.length >= 8 || !customService.trim()}
                    className="rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-40"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h1 className="text-2xl font-bold text-slate-900">Invoice &amp; quotation defaults</h1>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Quotation Prefix
                  </label>
                  <input
                    type="text"
                    value={quotationPrefix}
                    onChange={(e) => setQuotationPrefix(e.target.value.toUpperCase())}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Invoice Prefix
                  </label>
                  <input
                    type="text"
                    value={invoicePrefix}
                    onChange={(e) => setInvoicePrefix(e.target.value.toUpperCase())}
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
                <p className="font-semibold text-slate-900">Workspace Provisioning Summary</p>
                <p className="mt-1">
                  {businessName || 'Your Business'} ({tradeProfile.shortLabel}) •{' '}
                  {detectedCountryName} ({currency}) • Default Tax: {taxLabel} (
                  {taxProfile.defaultTaxRateBps / 100}%) • Plan: Free
                </p>
              </div>
            </div>
          )}

          {validationError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
            >
              {validationError}
            </div>
          )}

          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-40"
            >
              Back
            </button>
            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(4, s + 1))}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Continue
              </button>
            ) : (
              <button
                type="submit"
                id="onboarding-complete-btn"
                disabled={submitting}
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {submitting ? 'Provisioning Workspace...' : 'Launch Workspace'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
