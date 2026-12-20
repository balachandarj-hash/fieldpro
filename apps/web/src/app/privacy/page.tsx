import type { Metadata } from 'next';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: 'FieldPro privacy policy covering multi-tenant data protection, DPDP Act, and CCPA rights.',
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Privacy Policy</h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          FieldPro isolates every business&apos;s customer, job, photo, and billing data under strict
          multi-tenant access controls. Payment details are processed exclusively by Razorpay,
          Stripe, and Google Play—FieldPro never stores card numbers. Business owners may request a
          full data export or workspace deletion directly from Business Settings in alignment with
          India&apos;s DPDP Act and US CCPA/CPRA.
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
