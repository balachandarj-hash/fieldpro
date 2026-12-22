'use client';

import React from 'react';
import { useRegion } from '@/lib/region';

export function PricingFaqSection() {
  const { detectedCountryName, currency, taxLabel, paymentProvider } = useRegion();

  const faqs = [
    {
      q: 'Does one Pro subscription work on both Web and Android?',
      a: `Yes. Whether you subscribe via ${
        paymentProvider === 'razorpay' ? 'Razorpay on Web' : 'Stripe on Web'
      } or Google Play Billing on Android, your entitlement synchronizes centrally across all platforms.`,
    },
    {
      q: 'What happens to my data if I downgrade from Pro to Free?',
      a: 'We never delete your historical customers, jobs, quotations, or invoices. You can always view and export them; Free plan limits simply apply when creating new records.',
    },
    {
      q: `Are plans and taxes configured automatically for ${detectedCountryName}?`,
      a: `Yes. FieldPro detects your region (${detectedCountryName}) automatically and configures your workspace currency (${currency}) and ${taxLabel} calculations during onboarding.`,
    },
  ];

  return (
    <section className="mx-auto max-w-4xl px-4 pb-20 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-bold text-slate-900">Frequently Asked Questions</h2>
      <dl className="mt-6 space-y-4">
        {faqs.map((item) => (
          <div key={item.q} className="rounded-xl border border-slate-200 bg-white p-5">
            <dt className="text-sm font-bold text-slate-900">{item.q}</dt>
            <dd className="mt-1.5 text-sm text-slate-600">{item.a}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
