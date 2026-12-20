import type { Metadata } from 'next';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';
import { PricingSection } from '@/components/PricingSection';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Transparent Free and Pro plans for India (₹0 / ₹299/mo) and USA ($0 / $9.99/mo). One subscription syncs across Web and Android.',
};

const FAQS = [
  {
    q: 'Does one Pro subscription work on both Web and Android?',
    a: 'Yes. Whether you subscribe via Razorpay (India Web), Stripe (USA Web), or Google Play Billing (Android), your entitlement synchronizes centrally across all platforms.',
  },
  {
    q: 'What happens to my data if I downgrade from Pro to Free?',
    a: 'We never delete your historical customers, jobs, quotations, or invoices. You can always view and export them; Free plan limits simply apply when creating new records.',
  },
  {
    q: 'Do you support Indian GST and US Sales Tax?',
    a: 'Yes. During onboarding you pick your country and currency (INR or USD), and FieldPro automatically configures CGST/SGST/IGST or Sales Tax calculations.',
  },
];

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <MarketingHeader />
      <main className="flex-1">
        <PricingSection />
        <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold text-slate-900">Frequently Asked Questions</h2>
          <dl className="mt-6 space-y-4">
            {FAQS.map((item) => (
              <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-5">
                <dt className="text-sm font-bold text-slate-900">{item.q}</dt>
                <dd className="mt-1.5 text-sm text-slate-600">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
      <MarketingFooter />
    </div>
  );
}
