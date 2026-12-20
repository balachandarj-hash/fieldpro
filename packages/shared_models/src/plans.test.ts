import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN_CONFIG } from './index.js';

describe('@fieldpro/shared-models', () => {
  it('defines Free plan quotas matching product spec', () => {
    const free = DEFAULT_PLAN_CONFIG.free.entitlements;
    expect(free.maxCustomers).toBe(25);
    expect(free.maxMonthlyJobs).toBe(30);
    expect(free.maxMonthlyQuotations).toBe(10);
    expect(free.maxMonthlyInvoices).toBe(10);
  });

  it('defines India INR and USA USD Pro launch prices in minor units', () => {
    expect(DEFAULT_PLAN_CONFIG.pro.pricing.IN.monthlyMinor).toBe(29_900);
    expect(DEFAULT_PLAN_CONFIG.pro.pricing.IN.currency).toBe('INR');
    expect(DEFAULT_PLAN_CONFIG.pro.pricing.US.monthlyMinor).toBe(999);
    expect(DEFAULT_PLAN_CONFIG.pro.pricing.US.currency).toBe('USD');
  });
});
