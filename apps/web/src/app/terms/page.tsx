import type { Metadata } from 'next';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: 'FieldPro Terms of Service, Fair-Use Policy, and Subscription Terms.',
};

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <MarketingHeader />
      <main className="mx-auto max-w-3xl flex-1 px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-slate-900">Terms of Service</h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          By registering for FieldPro, you agree to maintain accurate business records, respect
          subscription fair-use ceilings on Pro plans, and comply with local tax and customer
          communication laws. Subscriptions renew automatically unless canceled prior to the end of
          the current billing cycle via your Billing Settings or Google Play Subscriptions.
        </p>
      </main>
      <MarketingFooter />
    </div>
  );
}
