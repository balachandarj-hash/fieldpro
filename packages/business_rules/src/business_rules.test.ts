import { describe, expect, it } from 'vitest';
import { DEFAULT_PLAN_CONFIG } from '@fieldpro/shared-models';
import {
  calculateDocumentTotals,
  canTransitionInvoiceStatus,
  canTransitionJobStatus,
  canTransitionQuotationStatus,
  computeInvoiceStatusFromPayment,
  evaluateQuota,
  formatMoney,
} from './index.js';

describe('@fieldpro/business-rules', () => {
  it('enforces Free plan customer and monthly job quotas accurately', () => {
    const freeEntitlements = { ...DEFAULT_PLAN_CONFIG.free.entitlements, status: 'active' as const };
    const nearLimit = evaluateQuota('customers', freeEntitlements, {
      periodKey: '2026-12',
      totalCustomers: 20,
      monthlyJobs: 10,
      monthlyQuotations: 3,
      monthlyInvoices: 2,
      activeTechnicians: 1,
    });
    expect(nearLimit.allowed).toBe(true);
    expect(nearLimit.isNearLimit).toBe(true);
    expect(nearLimit.usagePercent).toBe(80);

    const blocked = evaluateQuota('customers', freeEntitlements, {
      periodKey: '2026-12',
      totalCustomers: 25,
      monthlyJobs: 30,
      monthlyQuotations: 10,
      monthlyInvoices: 10,
      activeTechnicians: 1,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain('Upgrade to FieldPro Pro');
  });

  it('calculates India GST (CGST + SGST) and IGST using integer paise', () => {
    const intraState = calculateDocumentTotals({
      country: 'IN',
      isInterstateIndia: false,
      lineItems: [
        { id: '1', description: 'Split AC Servicing', quantity: 1, unitPriceMinor: 150_000, taxRateBps: 1800 },
        { id: '2', description: 'R32 Gas Top-up', quantity: 1, unitPriceMinor: 250_000, taxRateBps: 1800 },
      ],
    });
    expect(intraState.subtotalMinor).toBe(400_000);
    expect(intraState.taxTotalMinor).toBe(72_000);
    expect(intraState.grandTotalMinor).toBe(472_000);
    expect(intraState.taxBreakdown).toEqual([
      { label: 'CGST', amountMinor: 36_000 },
      { label: 'SGST', amountMinor: 36_000 },
    ]);

    const interState = calculateDocumentTotals({
      country: 'IN',
      isInterstateIndia: true,
      lineItems: [
        { id: '1', description: 'VRF Compressor', quantity: 1, unitPriceMinor: 1_000_000, taxRateBps: 1800 },
      ],
    });
    expect(interState.taxBreakdown).toEqual([{ label: 'IGST', amountMinor: 180_000 }]);
  });

  it('calculates US Sales Tax with discounts accurately', () => {
    const usInvoice = calculateDocumentTotals({
      country: 'US',
      lineItems: [
        { id: '1', description: 'HVAC Diagnostic', quantity: 1, unitPriceMinor: 10_000, taxRateBps: 825 },
      ],
      discountMinor: 2_000,
    });
    expect(usInvoice.subtotalMinor).toBe(10_000);
    expect(usInvoice.discountMinor).toBe(2_000);
    expect(usInvoice.taxTotalMinor).toBe(660); // 8.25% of $80.00
    expect(usInvoice.grandTotalMinor).toBe(8_660);
    expect(usInvoice.taxBreakdown).toEqual([{ label: 'Sales Tax', amountMinor: 660 }]);
  });

  it('validates job, quotation, and invoice state transitions', () => {
    expect(canTransitionJobStatus('scheduled', 'en_route')).toBe(true);
    expect(canTransitionJobStatus('completed', 'in_progress')).toBe(false);
    expect(canTransitionQuotationStatus('approved', 'converted')).toBe(true);
    expect(canTransitionInvoiceStatus('paid', 'void')).toBe(false);
    expect(computeInvoiceStatusFromPayment(10_000, 5_000, false)).toBe('partially_paid');
    expect(computeInvoiceStatusFromPayment(10_000, 10_000, true)).toBe('paid');
  });

  it('formats INR and USD currency cleanly', () => {
    expect(formatMoney(29_900, 'INR')).toBe('₹299');
    expect(formatMoney(999, 'USD')).toBe('$9.99');
  });
});
