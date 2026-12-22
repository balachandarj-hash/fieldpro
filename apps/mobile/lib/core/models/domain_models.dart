enum CountryCode { inCountry, us }

enum CurrencyCode { inr, usd }

enum BusinessRole { businessOwner, businessAdmin, staff, technician }

enum PlanTier { free, pro }

enum JobStatus { scheduled, enRoute, inProgress, completed, canceled }

enum QuotationStatus { draft, sent, approved, rejected, expired, converted }

enum InvoiceStatus { draft, sent, partiallyPaid, paid, overdue, voided }

class BusinessEntitlements {
  const BusinessEntitlements({
    required this.planId,
    required this.maxCustomers,
    required this.maxMonthlyJobs,
    required this.maxMonthlyQuotations,
    required this.maxMonthlyInvoices,
    required this.maxTechnicians,
    required this.customBranding,
    required this.advancedReminders,
    required this.detailedReports,
    required this.extendedBackup,
  });

  final PlanTier planId;
  final int maxCustomers;
  final int maxMonthlyJobs;
  final int maxMonthlyQuotations;
  final int maxMonthlyInvoices;
  final int maxTechnicians;
  final bool customBranding;
  final bool advancedReminders;
  final bool detailedReports;
  final bool extendedBackup;

  static const BusinessEntitlements defaultFree = BusinessEntitlements(
    planId: PlanTier.free,
    maxCustomers: 25,
    maxMonthlyJobs: 30,
    maxMonthlyQuotations: 10,
    maxMonthlyInvoices: 10,
    maxTechnicians: 1,
    customBranding: false,
    advancedReminders: false,
    detailedReports: false,
    extendedBackup: false,
  );
}

class BusinessUsage {
  const BusinessUsage({
    required this.periodKey,
    required this.totalCustomers,
    required this.monthlyJobs,
    required this.monthlyQuotations,
    required this.monthlyInvoices,
    required this.activeTechnicians,
  });

  final String periodKey;
  final int totalCustomers;
  final int monthlyJobs;
  final int monthlyQuotations;
  final int monthlyInvoices;
  final int activeTechnicians;
}

class DocumentLineItemInput {
  const DocumentLineItemInput({
    required this.id,
    required this.description,
    required this.quantity,
    required this.unitPriceMinor,
    required this.taxRateBps,
  });

  final String id;
  final String description;
  final double quantity;
  final int unitPriceMinor;
  final int taxRateBps;
}

class TaxBreakdownItem {
  const TaxBreakdownItem({required this.label, required this.amountMinor});

  final String label;
  final int amountMinor;
}

class CalculatedDocumentTotals {
  const CalculatedDocumentTotals({
    required this.subtotalMinor,
    required this.discountMinor,
    required this.taxTotalMinor,
    required this.grandTotalMinor,
    required this.taxBreakdown,
  });

  final int subtotalMinor;
  final int discountMinor;
  final int taxTotalMinor;
  final int grandTotalMinor;
  final List<TaxBreakdownItem> taxBreakdown;
}
