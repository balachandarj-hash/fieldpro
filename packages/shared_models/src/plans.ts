import type { CountryCode, CurrencyCode, PlanTier } from './enums.js';
import type { BusinessEntitlements } from './models.js';

export interface RegionalPriceConfig {
  country: CountryCode;
  currency: CurrencyCode;
  monthlyMinor: number;
  annualMinor: number;
  razorpayMonthlyPlanId?: string;
  razorpayAnnualPlanId?: string;
  stripeMonthlyPriceId?: string;
  stripeAnnualPriceId?: string;
  googlePlayMonthlyProductId?: string;
  googlePlayAnnualProductId?: string;
}

export interface PlanDefinition {
  planId: PlanTier;
  displayName: string;
  tagline: string;
  trialDays: number;
  entitlements: Omit<BusinessEntitlements, 'status'>;
  pricing: Record<CountryCode, RegionalPriceConfig>;
}

/**
 * Default launch plan configuration.
 * In production, runtime pricing is read from Firestore `platform_config/plans`
 * so the platform owner can update pricing without modifying application code.
 */
export const DEFAULT_PLAN_CONFIG: Record<PlanTier, PlanDefinition> = {
  free: {
    planId: 'free',
    displayName: 'Free',
    tagline: 'Everything an independent technician or small field service team needs to get started.',
    trialDays: 0,
    entitlements: {
      planId: 'free',
      maxCustomers: 25,
      maxMonthlyJobs: 30,
      maxMonthlyQuotations: 10,
      maxMonthlyInvoices: 10,
      maxTechnicians: 1,
      customBranding: false,
      advancedReminders: false,
      detailedReports: false,
      extendedBackup: false,
    },
    pricing: {
      IN: { country: 'IN', currency: 'INR', monthlyMinor: 0, annualMinor: 0 },
      US: { country: 'US', currency: 'USD', monthlyMinor: 0, annualMinor: 0 },
    },
  },
  pro: {
    planId: 'pro',
    displayName: 'Pro',
    tagline: 'Unlimited users (Admins, Staff & Technicians), custom branding, and automated reminders.',
    trialDays: 7,
    entitlements: {
      planId: 'pro',
      maxCustomers: 50_000, // Fair-use ceiling
      maxMonthlyJobs: 10_000, // Fair-use ceiling
      maxMonthlyQuotations: 5_000,
      maxMonthlyInvoices: 5_000,
      maxTechnicians: 999_999, // Unlimited users (Admins, Normal Users & Field Technicians)
      customBranding: true,
      advancedReminders: true,
      detailedReports: true,
      extendedBackup: true,
    },
    pricing: {
      IN: {
        country: 'IN',
        currency: 'INR',
        monthlyMinor: 29_900, // ₹299.00
        annualMinor: 299_000, // ₹2,990.00 (2 months free)
        googlePlayMonthlyProductId: 'fieldpro_pro_monthly',
        googlePlayAnnualProductId: 'fieldpro_pro_annual',
      },
      US: {
        country: 'US',
        currency: 'USD',
        monthlyMinor: 999, // $9.99
        annualMinor: 9_990, // $99.90 (2 months free)
        googlePlayMonthlyProductId: 'fieldpro_pro_monthly',
        googlePlayAnnualProductId: 'fieldpro_pro_annual',
      },
    },
  },
};
