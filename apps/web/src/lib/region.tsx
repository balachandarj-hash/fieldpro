'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CountryCode, CurrencyCode } from '@fieldpro/shared-models';
import { TRANSLATIONS, type TranslationDictionary, type UiLanguage } from './i18n';

export interface RegionContextValue {
  /** Canonical billing region ('IN' for India INR/Razorpay, 'US' for US & International USD/Stripe). */
  country: CountryCode;
  /** Exact ISO-3166 alpha-2 country code detected from visitor IP (e.g. 'IN', 'US', 'GB', 'AE', 'SG'). */
  detectedCountryCode: string;
  /** Human-readable detected country name (e.g. 'India', 'United States', 'United Kingdom'). */
  detectedCountryName: string;
  currency: CurrencyCode;
  currencySymbol: string;
  taxLabel: string;
  paymentProvider: 'razorpay' | 'stripe';
  detectedTimezone: string;
  isGeoReady: boolean;
  language: UiLanguage;
  t: TranslationDictionary;
  setLanguage: (lang: UiLanguage) => void;
}

const RegionContext = createContext<RegionContextValue | null>(null);

interface GeoState {
  country: CountryCode;
  detectedCountryCode: string;
  detectedCountryName: string;
  currency: CurrencyCode;
  currencySymbol: string;
  taxLabel: string;
  paymentProvider: 'razorpay' | 'stripe';
  detectedTimezone: string;
  isGeoReady: boolean;
}

function initialGeoFromBrowser(): GeoState {
  if (typeof window !== 'undefined') {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') {
        return {
          country: 'IN',
          detectedCountryCode: 'IN',
          detectedCountryName: 'India',
          currency: 'INR',
          currencySymbol: '₹',
          taxLabel: 'GST',
          paymentProvider: 'razorpay',
          detectedTimezone: 'Asia/Kolkata',
          isGeoReady: false,
        };
      }
      if (tz.startsWith('America/') || tz.startsWith('US/') || tz === 'Pacific/Honolulu') {
        return {
          country: 'US',
          detectedCountryCode: 'US',
          detectedCountryName: 'United States',
          currency: 'USD',
          currencySymbol: '$',
          taxLabel: 'Sales Tax',
          paymentProvider: 'stripe',
          detectedTimezone: tz || 'America/New_York',
          isGeoReady: false,
        };
      }
    } catch {
      // ignore Intl errors
    }
  }
  return {
    country: 'US',
    detectedCountryCode: 'US',
    detectedCountryName: 'United States',
    currency: 'USD',
    currencySymbol: '$',
    taxLabel: 'Sales Tax',
    paymentProvider: 'stripe',
    detectedTimezone: 'America/New_York',
    isGeoReady: false,
  };
}

export function RegionProvider({ children }: { children: React.ReactNode }) {
  const [geo, setGeo] = useState<GeoState>(initialGeoFromBrowser);
  const [language, setLanguage] = useState<UiLanguage>('en');

  useEffect(() => {
    let active = true;
    const tz = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      } catch {
        return '';
      }
    })();

    const query = tz ? `?tz=${encodeURIComponent(tz)}` : '';
    fetch(`/api/geo${query}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            detectedCountryCode?: string;
            detectedCountryName?: string;
            billingCountry?: CountryCode;
            currency?: CurrencyCode;
            currencySymbol?: string;
            taxLabel?: string;
            paymentProvider?: 'razorpay' | 'stripe';
            timezone?: string;
          } | null,
        ) => {
          if (!active || !data?.billingCountry) return;
          const billing: CountryCode = data.billingCountry === 'IN' ? 'IN' : 'US';
          setGeo({
            country: billing,
            detectedCountryCode: data.detectedCountryCode || billing,
            detectedCountryName:
              data.detectedCountryName || (billing === 'IN' ? 'India' : 'United States'),
            currency: data.currency === 'INR' ? 'INR' : 'USD',
            currencySymbol: data.currencySymbol || (billing === 'IN' ? '₹' : '$'),
            taxLabel: data.taxLabel || (billing === 'IN' ? 'GST' : 'Sales Tax'),
            paymentProvider: data.paymentProvider === 'razorpay' ? 'razorpay' : 'stripe',
            detectedTimezone:
              data.timezone || tz || (billing === 'IN' ? 'Asia/Kolkata' : 'America/New_York'),
            isGeoReady: true,
          });
        },
      )
      .catch(() => {
        if (active) {
          setGeo((prev) => ({ ...prev, isGeoReady: true }));
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Reset Tamil language if visitor is outside India
  useEffect(() => {
    if (geo.isGeoReady && geo.detectedCountryCode !== 'IN' && language === 'ta') {
      setLanguage('en');
    }
  }, [geo.isGeoReady, geo.detectedCountryCode, language]);

  const value = useMemo<RegionContextValue>(
    () => ({
      ...geo,
      language,
      t: TRANSLATIONS[language],
      setLanguage,
    }),
    [geo, language],
  );

  return <RegionContext.Provider value={value}>{children}</RegionContext.Provider>;
}

export function useRegion(): RegionContextValue {
  const ctx = useContext(RegionContext);
  if (!ctx) {
    throw new Error('useRegion must be used within RegionProvider');
  }
  return ctx;
}
