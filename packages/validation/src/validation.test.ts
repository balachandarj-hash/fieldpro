import { describe, expect, it } from 'vitest';
import {
  onboardingPayloadSchema,
  quotationInputSchema,
  recordPaymentInputSchema,
} from './index.js';

describe('@fieldpro/validation', () => {
  it('validates a complete India HVAC onboarding payload', () => {
    const parsed = onboardingPayloadSchema.safeParse({
      businessName: 'CoolAir HVAC Services',
      category: 'hvac',
      country: 'IN',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      businessEmail: 'owner@coolair.in',
      contactNumber: '+919840012345',
      address: {
        line1: '14 Anna Nagar East',
        city: 'Chennai',
        state: 'Tamil Nadu',
        postalCode: '600102',
        country: 'IN',
      },
      technicianCount: 3,
      servicesOffered: ['AC Repair', 'Gas Refill', 'AMC Maintenance'],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.quotationPrefix).toBe('QT');
      expect(parsed.data.invoicePrefix).toBe('INV');
    }
  });

  it('rejects negative line item unit prices in quotations', () => {
    const parsed = quotationInputSchema.safeParse({
      customerId: 'cust_1',
      currency: 'USD',
      lineItems: [
        {
          id: 'li_1',
          description: 'Filter replacement',
          quantity: 1,
          unitPriceMinor: -500,
          taxRateBps: 825,
        },
      ],
      validUntil: '2027-01-15T00:00:00.000Z',
    });
    expect(parsed.success).toBe(false);
  });

  it('requires positive payment amounts', () => {
    const parsed = recordPaymentInputSchema.safeParse({
      invoiceId: 'inv_1',
      amountMinor: 0,
      method: 'upi',
      paidAt: '2026-12-20T10:00:00.000Z',
    });
    expect(parsed.success).toBe(false);
  });
});
