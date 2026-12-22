'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Globe, MapPin, Menu, X } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useRegion } from '@/lib/region';

export function MarketingHeader() {
  const { detectedCountryCode, detectedCountryName, currency, currencySymbol, language, setLanguage, t } =
    useRegion();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" id="nav-brand-logo" aria-label="FieldPro Home">
            <BrandLogo />
          </Link>
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            <Link
              href="/features"
              id="nav-features"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              {t.nav.features}
            </Link>
            <Link
              href="/how-it-works"
              id="nav-how-it-works"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              How It Works
            </Link>
            <Link
              href="/pricing"
              id="nav-pricing"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              {t.nav.pricing}
            </Link>
            <Link
              href="/dashboard"
              id="nav-open-app"
              className="text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
            >
              {t.nav.dashboard}
            </Link>
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <span
            id="detected-region-badge"
            title={`Automatically detected region: ${detectedCountryName} (${currency})`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700"
          >
            <MapPin className="h-3.5 w-3.5 text-blue-700" />
            <span>
              {detectedCountryName} · {currency} {currencySymbol}
            </span>
          </span>

          {detectedCountryCode === 'IN' && (
            <button
              type="button"
              id="language-toggle"
              onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              title="Switch Language (English / Tamil)"
            >
              <Globe className="h-3.5 w-3.5 text-slate-500" />
              {language === 'en' ? 'EN' : 'தமிழ்'}
            </button>
          )}

          <Link
            href="/login"
            id="nav-login"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
          >
            {t.nav.login}
          </Link>
          <Link
            href="/register"
            id="nav-start-free"
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800"
          >
            {t.nav.startFree}
          </Link>
        </div>

        <button
          type="button"
          id="mobile-menu-toggle"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link
              href="/features"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.nav.features}
            </Link>
            <Link
              href="/how-it-works"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              How It Works
            </Link>
            <Link
              href="/pricing"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.nav.pricing}
            </Link>
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t.nav.dashboard}
            </Link>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-blue-700" />
                {detectedCountryName} ({currency} {currencySymbol})
              </span>
              {detectedCountryCode === 'IN' && (
                <button
                  type="button"
                  onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700"
                >
                  {language === 'en' ? 'தமிழ்' : 'English'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg border border-slate-300 py-2.5 text-center text-sm font-semibold text-slate-700"
              >
                {t.nav.login}
              </Link>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-blue-700 py-2.5 text-center text-sm font-semibold text-white"
              >
                {t.nav.startFree}
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
