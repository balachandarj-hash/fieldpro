import { describe, expect, it } from 'vitest';
import { buildOnboardingRecords } from './services/onboarding.js';

describe('@fieldpro/functions onboarding provisioning', () => {
  it('provisions an India HVAC business workspace with INR, GST, and Free entitlements', () => {
    const bundle = buildOnboardingRecords({
      uid: 'user_in_1',
      userEmail: 'ravi@coolair.in',
      displayName: 'Ravi Kumar',
      businessId: 'biz_coolair',
      technicianId: 'tech_ravi',
      auditLogId: 'aud_1',
      now: new Date('2026-12-20T10:00:00.000Z'),
      rawPayload: {
        businessName: 'CoolAir HVAC Services',
        category: 'hvac',
        country: 'IN',
        currency: 'INR',
        timezone: 'Asia/Kolkata',
        businessEmail: 'billing@coolair.in',
        contactNumber: '+919840012345',
        address: {
          line1: '14 Anna Nagar East',
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600102',
          country: 'IN',
        },
        technicianCount: 2,
        servicesOffered: ['AC Repair', 'Gas Refill'],
        quotationPrefix: 'QT',
        invoicePrefix: 'INV',
      },
    });

    expect(bundle.business.currency).toBe('INR');
    expect(bundle.business.taxSettings.taxLabel).toBe('GST');
    expect(bundle.business.taxSettings.defaultTaxRateBps).toBe(1800);
    expect(bundle.business.entitlements.planId).toBe('free');
    expect(bundle.business.entitlements.maxCustomers).toBe(25);
    expect(bundle.business.entitlements.maxMonthlyJobs).toBe(30);
    expect(bundle.membership.membershipId).toBe('biz_coolair_user_in_1');
    expect(bundle.membership.role).toBe('business_owner');
    expect(bundle.subscription.planId).toBe('free');
    expect(bundle.subscription.provider).toBe('none');
    expect(bundle.auditLog.action).toBe('business.created');
  });

  it('provisions a USA HVAC business workspace with USD and Sales Tax defaults', () => {
    const bundle = buildOnboardingRecords({
      uid: 'user_us_1',
      userEmail: 'mike@austinair.com',
      displayName: 'Mike Davis',
      rawPayload: {
        businessName: 'Austin Air Pros',
        category: 'hvac_install',
        country: 'US',
        currency: 'USD',
        timezone: 'America/Chicago',
        businessEmail: 'office@austinair.com',
        contactNumber: '+15125550199',
        address: {
          line1: '400 Congress Ave',
          city: 'Austin',
          state: 'TX',
          postalCode: '78701',
          country: 'US',
        },
        technicianCount: 4,
        servicesOffered: ['Central HVAC Maintenance'],
      },
    });

    expect(bundle.business.currency).toBe('USD');
    expect(bundle.business.taxSettings.taxLabel).toBe('Sales Tax');
    expect(bundle.business.taxSettings.defaultTaxRateBps).toBe(800);
    expect(bundle.userUpdate.preferredLocale).toBe('en-US');
    expect(bundle.userUpdate.onboardingCompleted).toBe(true);
  });
});
