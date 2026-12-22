import type { Metadata } from 'next';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';
import { PricingSection } from '@/components/PricingSection';
import { PricingFaqSection } from '@/components/PricingFaqSection';

export const metadata: Metadata = {
  title: 'Pricing',
  description:
    'Transparent Free and Pro plans automatically priced for your region. One subscription syncs across Web and Android.',
};

export default function PricingPage() {
  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <MarketingHeader />
      <main className="flex-1">
        <PricingSection />
        <PricingFaqSection />
      </main>
      <MarketingFooter />
    </div>
  );
}
