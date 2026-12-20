import React from 'react';
import { PricingSection } from '@/components/PricingSection';

export default function SubscriptionPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Subscription &amp; Billing
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          One server-controlled entitlement synced across Web (Razorpay / Stripe) and Android
          (Google Play Billing). Live checkout connects in Phase 6.
        </p>
      </div>
      <div className="-mx-4">
        <PricingSection />
      </div>
    </div>
  );
}
