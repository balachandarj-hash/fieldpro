import type { CountryCode, CurrencyCode } from '@fieldpro/shared-models';

export function formatMoney(amountMinor: number, currency: CurrencyCode): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: amountMinor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function defaultCurrencyForCountry(country: CountryCode): CurrencyCode {
  return country === 'IN' ? 'INR' : 'USD';
}

export function defaultTaxProfileForCountry(country: CountryCode): {
  taxLabel: 'GST' | 'Sales Tax';
  defaultTaxRateBps: number;
} {
  if (country === 'IN') {
    return { taxLabel: 'GST', defaultTaxRateBps: 1800 };
  }
  return { taxLabel: 'Sales Tax', defaultTaxRateBps: 800 };
}
