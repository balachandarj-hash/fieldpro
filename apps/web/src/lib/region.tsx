'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CountryCode, CurrencyCode } from '@fieldpro/shared-models';
import { defaultCurrencyForCountry } from '@fieldpro/business-rules';
import { TRANSLATIONS, type TranslationDictionary, type UiLanguage } from './i18n';

interface RegionContextValue {
  country: CountryCode;
  currency: CurrencyCode;
  language: UiLanguage;
  t: TranslationDictionary;
  setCountry: (country: CountryCode) => void;
  setLanguage: (lang: UiLanguage) => void;
}

const RegionContext = createContext<RegionContextValue | null>(null);

export function RegionProvider({ children }: { children: React.ReactNode }) {
  const [country, setCountry] = useState<CountryCode>('IN');
  const [language, setLanguage] = useState<UiLanguage>('en');

  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz.startsWith('America/') || tz.startsWith('US/') || tz.startsWith('Pacific/Honolulu')) {
        setCountry('US');
      } else {
        setCountry('IN');
      }
    } catch {
      setCountry('IN');
    }
  }, []);

  const value = useMemo<RegionContextValue>(
    () => ({
      country,
      currency: defaultCurrencyForCountry(country),
      language,
      t: TRANSLATIONS[language],
      setCountry,
      setLanguage,
    }),
    [country, language],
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
