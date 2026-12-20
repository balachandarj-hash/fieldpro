import 'package:flutter_test/flutter_test.dart';
import 'package:fieldpro_mobile/core/models/domain_models.dart';
import 'package:fieldpro_mobile/core/rules/business_rules.dart';

void main() {
  group('FieldPro Dart business rules parity', () {
    test('enforces Free plan quotas matching TypeScript @fieldpro/business-rules', () {
      const usage = BusinessUsage(
        periodKey: '2026-12',
        totalCustomers: 20,
        monthlyJobs: 30,
        monthlyQuotations: 4,
        monthlyInvoices: 2,
        activeTechnicians: 1,
      );

      final customerCheck = evaluateQuota(
        resource: QuotaResource.customers,
        entitlements: BusinessEntitlements.defaultFree,
        usage: usage,
      );
      expect(customerCheck.allowed, isTrue);
      expect(customerCheck.isNearLimit, isTrue);
      expect(customerCheck.usagePercent, 80);

      final jobCheck = evaluateQuota(
        resource: QuotaResource.monthlyJobs,
        entitlements: BusinessEntitlements.defaultFree,
        usage: usage,
      );
      expect(jobCheck.allowed, isFalse);
    });

    test('computes India GST (CGST + SGST) and US Sales Tax identically to TypeScript', () {
      final indiaTotals = calculateDocumentTotals(
        country: CountryCode.inCountry,
        lineItems: const [
          DocumentLineItemInput(
            id: '1',
            description: 'Split AC Servicing',
            quantity: 1,
            unitPriceMinor: 150000,
            taxRateBps: 1800,
          ),
          DocumentLineItemInput(
            id: '2',
            description: 'R32 Gas Top-up',
            quantity: 1,
            unitPriceMinor: 250000,
            taxRateBps: 1800,
          ),
        ],
      );
      expect(indiaTotals.subtotalMinor, 400000);
      expect(indiaTotals.taxTotalMinor, 72000);
      expect(indiaTotals.grandTotalMinor, 472000);
      expect(indiaTotals.taxBreakdown.length, 2);
      expect(indiaTotals.taxBreakdown[0].label, 'CGST');
      expect(indiaTotals.taxBreakdown[0].amountMinor, 36000);

      final usTotals = calculateDocumentTotals(
        country: CountryCode.us,
        lineItems: const [
          DocumentLineItemInput(
            id: '1',
            description: 'HVAC Diagnostic',
            quantity: 1,
            unitPriceMinor: 10000,
            taxRateBps: 825,
          ),
        ],
        discountMinor: 2000,
      );
      expect(usTotals.taxTotalMinor, 660);
      expect(usTotals.grandTotalMinor, 8660);
    });

    test('formats INR and USD minor units cleanly', () {
      expect(formatMoney(29900, CurrencyCode.inr), '₹299');
      expect(formatMoney(999, CurrencyCode.usd), '\$9.99');
    });
  });
}
