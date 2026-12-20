'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  FileSpreadsheet,
  Shield,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';
import { PricingSection } from '@/components/PricingSection';
import { useRegion } from '@/lib/region';

const WORKFLOWS = [
  {
    id: 'dispatch',
    title: 'Schedule & Dispatch',
    headline: 'Assign field service jobs in seconds, track progress live',
    description:
      'Log customer equipment & site asset details, dispatch technicians with trade-specific checklists, and monitor job status from Scheduled to En Route, In Progress, and Completed.',
    bullets: [
      'Customer equipment & asset profiles (brand, model, serial, spec, install date)',
      'Role-scoped technician views—each tech only sees assigned jobs',
      'Automated follow-up & AMC renewal reminders',
    ],
  },
  {
    id: 'android',
    title: 'Offline Android App',
    headline: 'Built for basements, rooftops, and budget Android phones',
    description:
      'Technicians complete checklists, capture before & after service photos, and generate customer PDFs even without signal. Everything syncs automatically once back online.',
    bullets: [
      'Material 3 high-contrast UI built for outdoor sunlight readability',
      'Automatic photo compression & background upload queue',
      'Instant push notifications on job assignments and updates',
    ],
  },
  {
    id: 'billing',
    title: 'Quotes, Invoices & Tax',
    headline: 'Professional PDF quotes & GST / Sales Tax invoices',
    description:
      'Create itemized quotations on site, convert approved quotes into invoices in one click, record UPI/Cash/Card/Bank payments, and track overdue balances.',
    bullets: [
      'Built-in India GST (CGST/SGST/IGST) and US Sales Tax support',
      'One-tap PDF sharing via WhatsApp or Email',
      'Custom business logo and footer branding on Pro',
    ],
  },
] as const;

export default function LandingPage() {
  const { t, country } = useRegion();
  const [activeTab, setActiveTab] = useState<(typeof WORKFLOWS)[number]['id']>('dispatch');
  const activeWorkflow = WORKFLOWS.find((w) => w.id === activeTab) ?? WORKFLOWS[0];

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
      priceCurrency: country === 'IN' ? 'INR' : 'USD',
    },
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MarketingHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
            <div className="lg:col-span-7">
              <p className="text-xs font-semibold tracking-wider text-blue-700 uppercase">
                All Field Service Trades • Web Dashboard + Native Android App
              </p>
              <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl lg:leading-[1.1]">
                {t.hero.title}
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
                {t.hero.subtitle}
              </p>
              <div className="mt-5 flex flex-wrap gap-1.5">
                {[
                  'HVAC & AC',
                  'Plumbing',
                  'Electrical',
                  'Solar & Inverter',
                  'Appliance Repair',
                  'Water Purifier / RO',
                  'Security & CCTV',
                  'Pest Control',
                  'Elevators & Lifts',
                  'Facility Maintenance',
                ].map((trade) => (
                  <span
                    key={trade}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                  >
                    {trade}
                  </span>
                ))}
              </div>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/register"
                  id="hero-start-free"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
                >
                  {t.hero.primaryCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/features"
                  id="hero-explore-features"
                  className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  {t.hero.secondaryCta}
                </Link>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  5-minute self-service onboarding
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Free plan forever (25 customers, 30 jobs/mo)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Strict multi-tenant data isolation
                </span>
              </div>
            </div>

            {/* Clean Functional Product Preview Card */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 p-6 text-white shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                  <div>
                    <p className="text-xs font-medium text-slate-400">Live Field Operations</p>
                    <p className="text-base font-semibold text-white">Today&apos;s Field Dispatch</p>
                  </div>
                  <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-400">
                    Web + Android Synced
                  </span>
                </div>
                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between rounded-xl bg-slate-900 p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-white">AC &amp; HVAC Service Call</p>
                      <p className="text-xs text-slate-400">09:30 AM • Before/After Photos Attached</p>
                    </div>
                    <span className="rounded-md bg-amber-500/20 px-2 py-1 text-xs font-semibold text-amber-300">
                      In Progress
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-900 p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-white">Solar Inverter &amp; Panel AMC</p>
                      <p className="text-xs text-slate-400">11:30 AM • Trade Checklist Ready Offline</p>
                    </div>
                    <span className="rounded-md bg-blue-500/20 px-2 py-1 text-xs font-semibold text-blue-300">
                      Scheduled
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-slate-900 p-3.5">
                    <div>
                      <p className="text-sm font-semibold text-white">
                        Invoice #INV-1042 ({country === 'IN' ? '₹4,720 GST' : '$185.00 Tax'})
                      </p>
                      <p className="text-xs text-slate-400">PDF Shared • Payment Recorded</p>
                    </div>
                    <span className="rounded-md bg-emerald-500/20 px-2 py-1 text-xs font-semibold text-emerald-300">
                      Paid
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Workflow Explorer */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              One platform from customer call to final payment
            </h2>
            <p className="mt-2 text-base text-slate-600">
              Designed for non-technical technicians and small service owners—no bloated enterprise
              menus.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="Core workflows">
            {WORKFLOWS.map((wf) => (
              <button
                key={wf.id}
                type="button"
                role="tab"
                id={`workflow-tab-${wf.id}`}
                aria-selected={activeTab === wf.id}
                onClick={() => setActiveTab(wf.id)}
                className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                  activeTab === wf.id
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                {wf.title}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
            <h3 className="text-xl font-bold text-slate-900">{activeWorkflow.headline}</h3>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              {activeWorkflow.description}
            </p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-3">
              {activeWorkflow.bullets.map((b) => (
                <li
                  key={b}
                  className="flex items-start gap-2.5 rounded-xl bg-slate-50 p-4 text-sm text-slate-800"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Core Pillars */}
        <section className="border-y border-slate-200 bg-white">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-16 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
            <div className="space-y-2">
              <Wrench className="h-6 w-6 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Built for Every Field Trade</h3>
              <p className="text-sm text-slate-600">
                Tailored presets for HVAC, plumbing, electrical, solar, appliance repair, RO, CCTV,
                pest control, lifts, and custom service teams.
              </p>
            </div>
            <div className="space-y-2">
              <Smartphone className="h-6 w-6 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Fast Native Android</h3>
              <p className="text-sm text-slate-600">
                Flutter Material 3 app tuned for budget phones with offline access and background
                sync.
              </p>
            </div>
            <div className="space-y-2">
              <Camera className="h-6 w-6 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Before &amp; After Proof</h3>
              <p className="text-sm text-slate-600">
                Attach compressed service photos directly to jobs so customers trust every repair.
              </p>
            </div>
            <div className="space-y-2">
              <Shield className="h-6 w-6 text-blue-700" />
              <h3 className="text-base font-bold text-slate-900">Tenant-Isolated Security</h3>
              <p className="text-sm text-slate-600">
                Strict database-level isolation, App Check, RBAC roles, and verified regional
                payments.
              </p>
            </div>
          </div>
        </section>

        <PricingSection />

        {/* Bottom CTA */}
        <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl bg-slate-950 p-8 text-white sm:flex-row sm:items-center sm:p-10">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                Ready to organize your field service business in 5 minutes?
              </h2>
              <p className="mt-2 text-sm text-slate-300">
                Start on the Free plan today. Upgrade to Pro only when your customer list grows.
              </p>
            </div>
            <Link
              href="/register"
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-500"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Create Free Workspace
            </Link>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
