import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Bell,
  Bot,
  Camera,
  FileText,
  HardHat,
  LineChart,
  ShieldCheck,
  Smartphone,
  Users,
} from 'lucide-react';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';

export const metadata: Metadata = {
  title: 'Features',
  description:
    'Explore FieldPro features for HVAC, plumbing, electrical, solar, appliance repair, and field service teams: job dispatch, offline Android app, photos, PDF quotes, GST & Sales Tax invoices, and AI support.',
};

const FEATURE_GROUPS = [
  {
    icon: Users,
    title: 'Customer & Equipment / Asset Profiles',
    description:
      'Store residential and commercial contacts alongside equipment brands, capacities, serial numbers, and full historical service timelines across any trade.',
  },
  {
    icon: HardHat,
    title: 'Service Jobs & Role-Based Dispatch',
    description:
      'Assign technicians, track status transitions from Scheduled to Completed, and keep sensitive business financials hidden from field tech accounts.',
  },
  {
    icon: Smartphone,
    title: 'Offline-First Android App',
    description:
      'Fast Material 3 Android app that caches assigned jobs locally and syncs checklists and photos automatically when connectivity returns.',
  },
  {
    icon: Camera,
    title: 'Before & After Photo Documentation',
    description:
      'Capture and compress on-site service photos in seconds to verify workmanship and prevent customer disputes.',
  },
  {
    icon: FileText,
    title: 'PDF Quotations & Tax-Ready Invoices',
    description:
      'Generate crisp PDF quotes and invoices with India GST (CGST/SGST/IGST) or US Sales Tax, 1-click quote-to-invoice conversion, and Pro custom branding.',
  },
  {
    icon: Bell,
    title: 'Automated Reminders & Push Alerts',
    description:
      'Never miss an AMC renewal, recurring preventive maintenance follow-up, or overdue invoice with automated push and email notifications.',
  },
  {
    icon: LineChart,
    title: 'Revenue & Technician Reports',
    description:
      'Track monthly revenue, quotation approval rates, technician completion metrics, and unpaid balances in INR or USD.',
  },
  {
    icon: Bot,
    title: 'Grounded AI Support Assistant',
    description:
      'Get instant step-by-step answers powered by Gemini from verified FieldPro guides, with automatic human escalation for billing or account issues.',
  },
  {
    icon: ShieldCheck,
    title: 'Multi-Tenant Security & Backups',
    description:
      'Database-level tenant isolation, Firebase App Check, audit logs, automated cloud backups, and self-service data export.',
  },
];

export default function FeaturesPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <MarketingHeader />
      <main className="mx-auto max-w-7xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Every tool a modern field service business needs—without complexity.
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Whether you run HVAC, plumbing, electrical, solar, appliance repair, CCTV, or facility
            maintenance, FieldPro unifies your office web dashboard and field technicians&apos;
            Android phones on one real-time cloud backend.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURE_GROUPS.map((f) => {
            const Icon = f.icon;
            return (
              <article
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-900">{f.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.description}</p>
              </article>
            );
          })}
        </div>

        <div className="mt-14 flex flex-wrap items-center gap-4">
          <Link
            href="/register"
            className="rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Start Free Account
          </Link>
          <Link
            href="/pricing"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Compare Free vs. Pro
          </Link>
        </div>
      </main>
      <MarketingFooter />
    </div>
  );
}
