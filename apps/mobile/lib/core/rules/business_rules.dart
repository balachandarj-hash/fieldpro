import 'package:intl/intl.dart';
import '../models/domain_models.dart';

enum QuotaResource {
  customers,
  monthlyJobs,
  monthlyQuotations,
  monthlyInvoices,
  technicians,
}

class QuotaCheckResult {
  const QuotaCheckResult({
    required this.allowed,
    required this.resource,
    required this.current,
    required this.limit,
    required this.usagePercent,
    required this.isNearLimit,
  });

  final bool allowed;
  final QuotaResource resource;
  final int current;
  final int limit;
  final int usagePercent;
  final bool isNearLimit;
}

QuotaCheckResult evaluateQuota({
  required QuotaResource resource,
  required BusinessEntitlements entitlements,
  required BusinessUsage usage,
}) {
  late final int current;
  late final int limit;

  switch (resource) {
    case QuotaResource.customers:
      current = usage.totalCustomers;
      limit = entitlements.maxCustomers;
    case QuotaResource.monthlyJobs:
      current = usage.monthlyJobs;
      limit = entitlements.maxMonthlyJobs;
    case QuotaResource.monthlyQuotations:
      current = usage.monthlyQuotations;
      limit = entitlements.maxMonthlyQuotations;
    case QuotaResource.monthlyInvoices:
      current = usage.monthlyInvoices;
      limit = entitlements.maxMonthlyInvoices;
    case QuotaResource.technicians:
      current = usage.activeTechnicians;
      limit = entitlements.maxTechnicians;
  }

  final usagePercent = limit > 0 ? ((current / limit) * 100).round().clamp(0, 100) : 100;
  return QuotaCheckResult(
    allowed: current < limit,
    resource: resource,
    current: current,
    limit: limit,
    usagePercent: usagePercent,
    isNearLimit: usagePercent >= 80,
  );
}

/// Deterministic minor-unit integer tax calculation mirroring packages/business_rules.
CalculatedDocumentTotals calculateDocumentTotals({
  required CountryCode country,
  required List<DocumentLineItemInput> lineItems,
  int discountMinor = 0,
  bool isInterstateIndia = false,
}) {
  var subtotalMinor = 0;
  var rawTaxMinor = 0;

  for (final item in lineItems) {
    final lineTotalMinor = (item.quantity * item.unitPriceMinor).round();
    subtotalMinor += lineTotalMinor;
    rawTaxMinor += ((lineTotalMinor * item.taxRateBps) / 10000).round();
  }

  final safeDiscount = discountMinor.clamp(0, subtotalMinor);
  final taxableRatio = subtotalMinor > 0 ? (subtotalMinor - safeDiscount) / subtotalMinor : 1.0;
  final taxTotalMinor = (rawTaxMinor * taxableRatio).round();
  final grandTotalMinor = subtotalMinor - safeDiscount + taxTotalMinor;

  final breakdown = <TaxBreakdownItem>[];
  if (taxTotalMinor > 0) {
    if (country == CountryCode.inCountry) {
      if (isInterstateIndia) {
        breakdown.add(TaxBreakdownItem(label: 'IGST', amountMinor: taxTotalMinor));
      } else {
        final cgst = taxTotalMinor ~/ 2;
        final sgst = taxTotalMinor - cgst;
        breakdown.add(TaxBreakdownItem(label: 'CGST', amountMinor: cgst));
        breakdown.add(TaxBreakdownItem(label: 'SGST', amountMinor: sgst));
      }
    } else {
      breakdown.add(TaxBreakdownItem(label: 'Sales Tax', amountMinor: taxTotalMinor));
    }
  }

  return CalculatedDocumentTotals(
    subtotalMinor: subtotalMinor,
    discountMinor: safeDiscount,
    taxTotalMinor: taxTotalMinor,
    grandTotalMinor: grandTotalMinor,
    taxBreakdown: breakdown,
  );
}

String formatMoney(int amountMinor, CurrencyCode currency) {
  final isInr = currency == CurrencyCode.inr;
  final formatter = NumberFormat.currency(
    locale: isInr ? 'en_IN' : 'en_US',
    symbol: isInr ? '₹' : '\$',
    decimalDigits: amountMinor % 100 == 0 ? 0 : 2,
  );
  return formatter.format(amountMinor / 100.0);
}
