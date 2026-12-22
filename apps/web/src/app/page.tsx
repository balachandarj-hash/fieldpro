'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Sparkles,
  WifiOff,
} from 'lucide-react';
import { TRADE_PROFILES, type BusinessCategory } from '@fieldpro/shared-models';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';
import { PricingSection } from '@/components/PricingSection';
import { useRegion } from '@/lib/region';

const SHOWCASE_TRADES_BASE: Array<{
  title: string;
  subtitle: string;
  file: string;
  alt: string;
  highlights: string[];
}> = [
  {
    title: 'HVAC, Cooling & Solar',
    subtitle: 'AC repair, VRF installs, rooftop solar & inverter AMC',
    file: 'trade-hvac-solar.jpg',
    alt: 'Field service technician inspecting rooftop solar inverter and commercial HVAC unit',
    highlights: ['Equipment serial & warranty history', 'Seasonal AMC renewal reminders'],
  },
  {
    title: 'Plumbing & Electrical',
    subtitle: 'Leak repairs, panels, wiring, pumps & EV chargers',
    file: 'trade-plumbing-electrical.jpg',
    alt: 'Licensed electrical and plumbing technician testing a residential breaker panel beside copper piping',
    highlights: ['Safety & pressure-test checklists', 'Itemized parts & labor billing'],
  },
  {
    title: 'Appliance, RO, CCTV & Facilities',
    subtitle: 'Water purifiers, appliances, security, pest & lifts',
    file: 'trade-appliance-smart.jpg',
    alt: 'Field service engineer servicing a wall-mounted water purifier and home appliance with a tablet',
    highlights: ['Multi-visit recurring schedules', 'Before & after photo sign-off'],
  },
];

const FEATURED_TRADE_TABS: BusinessCategory[] = [
  'hvac',
  'plumbing',
  'electrical',
  'solar',
  'appliance_repair',
  'water_purifier',
  'security_cctv',
  'pest_control',
  'elevator_lift',
  'cleaning_facility',
];

export default function LandingPage() {
  const { t, country, detectedCountryCode, detectedCountryName, currency, currencySymbol, taxLabel } =
    useRegion();
  const [selectedTrade, setSelectedTrade] = useState<BusinessCategory>('hvac');
  const activeProfile = TRADE_PROFILES[selectedTrade];
  const imgDir = detectedCountryCode === 'IN' ? 'in' : 'us';
  const showcaseTrades = SHOWCASE_TRADES_BASE.map((item) => ({
    ...item,
    image: `/images/${imgDir}/${item.file}`,
  }));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'FieldPro',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web, Android',
    description:
      'Multi-tenant Field Service Management platform for HVAC, plumbing, electrical, solar, appliance repair, maintenance, and all field service companies.',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: currency,
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MarketingHeader />

      <main className="flex-1">
        {/* HERO SECTION */}
        <section className="relative overflow-hidden border-b border-slate-200/80 bg-[#FAFBFD]">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8 lg:py-22">
            {/* Hero Copy */}
            <div className="lg:col-span-6">
              <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                Field Service OS · Web Dashboard + Native Android
              </p>
              <h1 className="mt-4 text-4xl font-extrabold tracking-[-0.03em] text-slate-950 sm:text-5xl lg:text-[3.35rem] lg:leading-[1.06]">
                {t.hero.title}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {t.hero.subtitle}
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  id="hero-start-free"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-blue-800 hover:shadow-md"
                >
                  {t.hero.primaryCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/how-it-works"
                  id="hero-watch-how-it-works"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <PlayCircle className="h-4 w-4 text-blue-700" />
                  Watch How It Works
                </Link>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs font-medium text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Free forever (1 user, up to 25 customers)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Unlimited team users on Pro
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  5-minute self-service onboarding
                </span>
              </div>
            </div>

            {/* Hero Editorial Photograph */}
            <div className="lg:col-span-6">
              <div className="relative">
                <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-slate-900 shadow-2xl shadow-slate-900/10">
                  <img
                    src={`/images/${imgDir}/hero-field-team.jpg`}
                    alt="FieldPro field service technician checking job details on a smartphone beside a stocked service van"
                    width={1344}
                    height={756}
                    className="aspect-[16/10] w-full object-cover object-center"
                  />
                </div>

                {/* Single clean floating status card */}
                <div className="mt-4 flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white/95 px-5 py-3.5 shadow-lg shadow-slate-900/5 backdrop-blur sm:absolute sm:-bottom-5 sm:right-5 sm:left-5 sm:mt-0">
                  <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Check className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        Job #JOB-1042 Completed · Photos Synced
                      </p>
                      <p className="text-[11px] text-slate-500">
                        PDF Invoice sent &amp; marked Paid (
                        {country === 'IN' ? `₹4,720 incl. ${taxLabel}` : `$185.00 incl. ${taxLabel}`})
                      </p>
                    </div>
                  </div>
                  <span className="hidden rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 sm:inline-block">
                    Web + Android
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* METRICS / PROOF STRIP */}
        <section className="border-b border-slate-200/80 bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-y divide-slate-100 px-4 py-10 sm:px-6 md:grid-cols-4 md:divide-x md:divide-y-0 lg:px-8">
            <div className="px-4 py-3 md:first:pl-0">
              <p className="font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                16+
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Field service industries pre-configured (+ custom services)
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                &lt; 5 min
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                From signup to live workspace, tax rules &amp; PDF templates
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                100%
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Offline-ready Android field app with background photo sync
              </p>
            </div>
            <div className="px-4 py-3 md:last:pr-0">
              <p className="font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                {currencySymbol}0
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                Forever Free starter plan for solo techs &amp; small crews
              </p>
            </div>
          </div>
        </section>

        {/* BUILT FOR EVERY FIELD SERVICE TRADE (PHOTO SHOWCASE) */}
        <section id="trades-explorer" className="bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                  Every Trade, One Clean Platform
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] text-slate-950 sm:text-4xl">
                  Tailored for the exact fieldwork your team does every day
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-slate-600">
                Whether you fix air conditioners, wire panels, install solar plants, or maintain
                commercial buildings, FieldPro adapts its categories, checklists, and invoices to
                your trade.
              </p>
            </div>

            {/* 3 Editorial Photo Cards */}
            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {showcaseTrades.map((card) => (
                <article
                  key={card.title}
                  className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-slate-900/5"
                >
                  <div className="overflow-hidden bg-slate-100">
                    <img
                      src={card.image}
                      alt={card.alt}
                      width={1152}
                      height={864}
                      loading="lazy"
                      className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-6">
                    <h3 className="text-lg font-bold tracking-tight text-slate-950">
                      {card.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{card.subtitle}</p>
                    <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                      {card.highlights.map((item) => (
                        <li
                          key={item}
                          className="flex items-center gap-2 text-xs font-medium text-slate-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-blue-700" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>

            {/* Interactive Trade Configurator Preview */}
            <div className="mt-14 rounded-3xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8 lg:p-10">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div>
                  <h3 className="text-xl font-bold tracking-tight text-slate-950">
                    Preview your trade&apos;s ready-to-use workspace
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    Select any industry below to inspect the services and technician checklist
                    FieldPro provisions automatically.
                  </p>
                </div>
                <Link
                  href="/register"
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  Launch {activeProfile.shortLabel} Workspace Free
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div
                className="mt-6 flex flex-wrap gap-2"
                role="tablist"
                aria-label="Preview trade presets"
              >
                {FEATURED_TRADE_TABS.map((cat) => {
                  const prof = TRADE_PROFILES[cat];
                  const active = selectedTrade === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      id={`trade-tab-${cat}`}
                      aria-selected={active}
                      onClick={() => setSelectedTrade(cat)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                        active
                          ? 'bg-blue-700 text-white shadow-xs'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {prof.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 grid gap-6 border-t border-slate-200/80 pt-6 md:grid-cols-3">
                <div>
                  <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Pre-Loaded Services
                  </p>
                  <ul className="mt-3 space-y-2">
                    {activeProfile.defaultServices.slice(0, 4).map((svc) => (
                      <li
                        key={svc}
                        className="flex items-center gap-2 text-sm font-medium text-slate-800"
                      >
                        <Check className="h-4 w-4 shrink-0 text-blue-700" />
                        {svc}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Technician Field Checklist
                  </p>
                  <ul className="mt-3 space-y-2">
                    {activeProfile.defaultChecklist.map((chk) => (
                      <li
                        key={chk.id}
                        className="flex items-start gap-2 text-sm text-slate-700"
                      >
                        <ClipboardCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{chk.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="text-xs font-bold tracking-wider text-slate-500 uppercase">
                    Job Categories &amp; Asset Tracking
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {activeProfile.defaultServiceCategories.map((catName) => (
                      <span
                        key={catName}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700"
                      >
                        {catName}
                      </span>
                    ))}
                  </div>
                  <p className="mt-4 text-xs text-slate-500">
                    Tracks customer <strong className="text-slate-700">{activeProfile.assetLabel}</strong>{' '}
                    profiles, serial numbers, and full repair history—plus you can add custom
                    services anytime.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ALTERNATING EDITORIAL PRODUCT STORIES */}
        <section className="border-y border-slate-200/80 bg-[#FAFBFD] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl space-y-24 px-4 sm:px-6 lg:px-8">
            {/* Story 1: Office Dispatch & Control */}
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
                  <img
                    src={`/images/${imgDir}/owner-office-dispatch.jpg`}
                    alt="Service business owner managing job dispatch and invoicing from a sunlit office while a technician heads out to a van"
                    width={1344}
                    height={756}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              </div>
              <div className="lg:col-span-5">
                <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                  Office Dispatch &amp; Billing
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] text-slate-950">
                  Run your whole office without spreadsheets or WhatsApp chaos
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  See every customer, scheduled job, assigned technician, pending quotation, and
                  unpaid invoice in one calm dashboard. Convert approved quotes into tax-ready
                  invoices in one click.
                </p>
                <ul className="mt-6 space-y-3.5">
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <FileText className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">
                        {detectedCountryName} {taxLabel} &amp; {currency} Ready:
                      </strong>{' '}
                      Automatic tax calculation, custom prefixes, and instant PDF sharing.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">Role-Based Privacy:</strong> Technicians
                      only see their assigned jobs—your pricing, revenue, and customer list stay
                      protected.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">Built-In AI Help &amp; Reminders:</strong>{' '}
                      Automated AMC renewals, payment follow-ups, and 24/7 Gemini support inside
                      your workspace.
                    </span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Story 2: On-Site Mobile Proof & Offline Sync */}
            <div className="grid items-center gap-12 lg:grid-cols-12">
              <div className="order-2 lg:order-1 lg:col-span-5">
                <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                  Native Android Field App
                </p>
                <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] text-slate-950">
                  Before &amp; after photo proof—even with zero signal
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  Basements, mechanical rooms, and rooftops shouldn&apos;t slow your crew down.
                  FieldPro&apos;s Material 3 Android app is tuned for low-cost phones and syncs
                  automatically the moment signal returns.
                </p>
                <ul className="mt-6 space-y-3.5">
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <Camera className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">Compressed Site Photos:</strong> Capture
                      before &amp; after proof directly on the job to eliminate billing disputes.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">Offline-First Queue:</strong> Check off
                      tasks, update job status, and queue photos offline with automatic cloud sync.
                    </span>
                  </li>
                  <li className="flex items-start gap-3 text-sm text-slate-700">
                    <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <span>
                      <strong className="text-slate-900">One Subscription, Both Platforms:</strong>{' '}
                      Web dashboard and Android app share the same live database in real time.
                    </span>
                  </li>
                </ul>
              </div>
              <div className="order-1 lg:order-2 lg:col-span-7">
                <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
                  <img
                    src={`/images/${imgDir}/mobile-field-capture.jpg`}
                    alt="Technician capturing a before-and-after completion photo of a serviced equipment unit using an Android smartphone"
                    width={1152}
                    height={864}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW IT WORKS IN 3 STEPS */}
        <section className="bg-white py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                Zero Implementation Fees
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-[-0.025em] text-slate-950">
                Go live in three effortless steps
              </h2>
            </div>

            <div className="mt-12 grid gap-8 md:grid-cols-3">
              {[
                {
                  num: '01',
                  title: 'Pick your trade & region',
                  desc: 'Sign up with Google or email, choose your field service industry, and let FieldPro configure your currency, tax profile, and services automatically.',
                },
                {
                  num: '02',
                  title: 'Dispatch & complete jobs',
                  desc: 'Add customers, schedule visits, assign technicians, complete trade checklists, and attach before/after photos from web or Android.',
                },
                {
                  num: '03',
                  title: 'Quote, invoice & get paid',
                  desc: 'Send professional PDF quotations, convert them into invoices in one click, record UPI/Card/Cash/Bank payments, and automate follow-ups.',
                },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-2xl border border-slate-200 bg-[#FAFBFD] p-7"
                >
                  <span className="font-display text-sm font-extrabold tracking-wider text-blue-700">
                    {step.num}
                  </span>
                  <h3 className="mt-3 text-lg font-bold tracking-tight text-slate-950">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRANSPARENT PRICING */}
        <div className="border-t border-slate-200/80 bg-[#FAFBFD]">
          <PricingSection />
        </div>

        {/* CLOSING CONVERSION BANNER */}
        <section className="bg-white px-4 py-20 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-slate-950 text-white shadow-2xl">
            <div className="grid items-center lg:grid-cols-12">
              <div className="p-8 sm:p-12 lg:col-span-7 lg:p-14">
                <p className="text-xs font-bold tracking-[0.14em] text-sky-400 uppercase">
                  Start Free Today
                </p>
                <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.025em] text-white sm:text-4xl">
                  Give your field team the clarity they deserve.
                </h2>
                <p className="mt-4 max-w-lg text-sm leading-relaxed text-slate-300 sm:text-base">
                  Create your multi-tenant workspace in under 5 minutes. Stay on the Free plan as
                  long as you need—upgrade to Pro only when your customer base grows.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Link
                    href="/register"
                    id="footer-cta-register"
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                  >
                    Create Free Workspace
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/features"
                    className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-6 py-3.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
                  >
                    Explore All Features
                  </Link>
                </div>
              </div>
              <div className="relative h-64 lg:col-span-5 lg:h-full">
                <img
                  src={`/images/${imgDir}/owner-office-dispatch.jpg`}
                  alt="Field service owner smiling in workshop office"
                  width={1344}
                  height={756}
                  loading="lazy"
                  className="h-full w-full object-cover object-center opacity-90"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent lg:bg-gradient-to-r lg:from-slate-950 lg:via-slate-950/20 lg:to-transparent" />
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
