import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../core/models/domain_models.dart';
import '../../core/rules/business_rules.dart';

class CustomerRecord {
  const CustomerRecord({
    required this.customerId,
    required this.name,
    required this.phone,
    required this.city,
    required this.addressLine,
    required this.customerType,
    this.equipmentSummary,
  });

  final String customerId;
  final String name;
  final String phone;
  final String city;
  final String addressLine;
  final String customerType;
  final String? equipmentSummary;
}

class ChecklistItemRecord {
  const ChecklistItemRecord({
    required this.id,
    required this.label,
    required this.completed,
  });

  final String id;
  final String label;
  final bool completed;

  ChecklistItemRecord copyWith({bool? completed}) => ChecklistItemRecord(
        id: id,
        label: label,
        completed: completed ?? this.completed,
      );
}

class JobRecord {
  const JobRecord({
    required this.jobId,
    required this.jobNumber,
    required this.customerId,
    required this.customerName,
    required this.customerPhone,
    required this.serviceAddress,
    required this.title,
    required this.serviceCategory,
    required this.status,
    required this.scheduledAt,
    required this.checklist,
    this.assignedTechnicianName,
  });

  final String jobId;
  final String jobNumber;
  final String customerId;
  final String customerName;
  final String customerPhone;
  final String serviceAddress;
  final String title;
  final String serviceCategory;
  final JobStatus status;
  final DateTime scheduledAt;
  final List<ChecklistItemRecord> checklist;
  final String? assignedTechnicianName;

  JobRecord copyWith({
    JobStatus? status,
    List<ChecklistItemRecord>? checklist,
  }) =>
      JobRecord(
        jobId: jobId,
        jobNumber: jobNumber,
        customerId: customerId,
        customerName: customerName,
        customerPhone: customerPhone,
        serviceAddress: serviceAddress,
        title: title,
        serviceCategory: serviceCategory,
        status: status ?? this.status,
        scheduledAt: scheduledAt,
        checklist: checklist ?? this.checklist,
        assignedTechnicianName: assignedTechnicianName,
      );
}

class QuotationRecord {
  const QuotationRecord({
    required this.quotationId,
    required this.quotationNumber,
    required this.customerId,
    required this.customerName,
    required this.currency,
    required this.country,
    required this.lineItems,
    required this.totals,
    required this.status,
    required this.createdAt,
    required this.validUntil,
  });

  final String quotationId;
  final String quotationNumber;
  final String customerId;
  final String customerName;
  final CurrencyCode currency;
  final CountryCode country;
  final List<DocumentLineItemInput> lineItems;
  final CalculatedDocumentTotals totals;
  final QuotationStatus status;
  final DateTime createdAt;
  final DateTime validUntil;

  QuotationRecord copyWith({QuotationStatus? status}) => QuotationRecord(
        quotationId: quotationId,
        quotationNumber: quotationNumber,
        customerId: customerId,
        customerName: customerName,
        currency: currency,
        country: country,
        lineItems: lineItems,
        totals: totals,
        status: status ?? this.status,
        createdAt: createdAt,
        validUntil: validUntil,
      );
}

class InvoiceRecord {
  const InvoiceRecord({
    required this.invoiceId,
    required this.invoiceNumber,
    required this.customerId,
    required this.customerName,
    required this.currency,
    required this.country,
    required this.lineItems,
    required this.totals,
    required this.amountPaidMinor,
    required this.status,
    required this.issuedAt,
    required this.dueAt,
  });

  final String invoiceId;
  final String invoiceNumber;
  final String customerId;
  final String customerName;
  final CurrencyCode currency;
  final CountryCode country;
  final List<DocumentLineItemInput> lineItems;
  final CalculatedDocumentTotals totals;
  final int amountPaidMinor;
  final InvoiceStatus status;
  final DateTime issuedAt;
  final DateTime dueAt;

  int get amountDueMinor => (totals.grandTotalMinor - amountPaidMinor).clamp(0, totals.grandTotalMinor);

  InvoiceRecord copyWith({
    int? amountPaidMinor,
    InvoiceStatus? status,
  }) =>
      InvoiceRecord(
        invoiceId: invoiceId,
        invoiceNumber: invoiceNumber,
        customerId: customerId,
        customerName: customerName,
        currency: currency,
        country: country,
        lineItems: lineItems,
        totals: totals,
        amountPaidMinor: amountPaidMinor ?? this.amountPaidMinor,
        status: status ?? this.status,
        issuedAt: issuedAt,
        dueAt: dueAt,
      );
}

class PaymentRecord {
  const PaymentRecord({
    required this.paymentId,
    required this.invoiceId,
    required this.amountMinor,
    required this.currency,
    required this.method,
    required this.paidAt,
  });

  final String paymentId;
  final String invoiceId;
  final int amountMinor;
  final CurrencyCode currency;
  final String method;
  final DateTime paidAt;
}

class FsmWorkspaceState {
  const FsmWorkspaceState({
    this.customers = const [],
    this.jobs = const [],
    this.quotations = const [],
    this.invoices = const [],
    this.payments = const [],
  });

  final List<CustomerRecord> customers;
  final List<JobRecord> jobs;
  final List<QuotationRecord> quotations;
  final List<InvoiceRecord> invoices;
  final List<PaymentRecord> payments;

  FsmWorkspaceState copyWith({
    List<CustomerRecord>? customers,
    List<JobRecord>? jobs,
    List<QuotationRecord>? quotations,
    List<InvoiceRecord>? invoices,
    List<PaymentRecord>? payments,
  }) =>
      FsmWorkspaceState(
        customers: customers ?? this.customers,
        jobs: jobs ?? this.jobs,
        quotations: quotations ?? this.quotations,
        invoices: invoices ?? this.invoices,
        payments: payments ?? this.payments,
      );
}

class FsmWorkspaceNotifier extends StateNotifier<FsmWorkspaceState> {
  FsmWorkspaceNotifier() : super(const FsmWorkspaceState());

  int _seq = 1;

  String? addCustomer({
    required String name,
    required String phone,
    required String city,
    required String addressLine,
    required String customerType,
    String? equipmentSummary,
  }) {
    final quota = evaluateQuota(
      resource: QuotaResource.customers,
      entitlements: BusinessEntitlements.defaultFree,
      usage: BusinessUsage(
        periodKey: '2026-12',
        totalCustomers: state.customers.length,
        monthlyJobs: state.jobs.length,
        monthlyQuotations: state.quotations.length,
        monthlyInvoices: state.invoices.length,
        activeTechnicians: 1,
      ),
    );
    if (!quota.allowed) {
      return 'Free plan customer limit reached (25/25). Upgrade to Pro.';
    }

    final item = CustomerRecord(
      customerId: 'cust_${_seq++}',
      name: name.trim(),
      phone: phone.trim(),
      city: city.trim(),
      addressLine: addressLine.trim(),
      customerType: customerType,
      equipmentSummary: equipmentSummary?.trim().isEmpty ?? true ? null : equipmentSummary!.trim(),
    );
    state = state.copyWith(customers: [item, ...state.customers]);
    return null;
  }

  String? addJob({
    required CustomerRecord customer,
    required String title,
    required String category,
  }) {
    final quota = evaluateQuota(
      resource: QuotaResource.monthlyJobs,
      entitlements: BusinessEntitlements.defaultFree,
      usage: BusinessUsage(
        periodKey: '2026-12',
        totalCustomers: state.customers.length,
        monthlyJobs: state.jobs.length,
        monthlyQuotations: state.quotations.length,
        monthlyInvoices: state.invoices.length,
        activeTechnicians: 1,
      ),
    );
    if (!quota.allowed) {
      return 'Free plan monthly job limit reached (30/30). Upgrade to Pro.';
    }

    final idNum = _seq++;
    final job = JobRecord(
      jobId: 'job_$idNum',
      jobNumber: 'JOB-${idNum.toString().padLeft(4, '0')}',
      customerId: customer.customerId,
      customerName: customer.name,
      customerPhone: customer.phone,
      serviceAddress: '${customer.addressLine}, ${customer.city}',
      title: title.trim(),
      serviceCategory: category,
      status: JobStatus.scheduled,
      scheduledAt: DateTime.now(),
      checklist: const [
        ChecklistItemRecord(id: 'c1', label: 'Inspect indoor coil & filter', completed: false),
        ChecklistItemRecord(id: 'c2', label: 'Measure refrigerant pressure', completed: false),
        ChecklistItemRecord(id: 'c3', label: 'Verify outlet cooling temp', completed: false),
      ],
    );
    state = state.copyWith(jobs: [job, ...state.jobs]);
    return null;
  }

  void advanceJobStatus(String jobId, JobStatus nextStatus) {
    state = state.copyWith(
      jobs: state.jobs.map((j) => j.jobId == jobId ? j.copyWith(status: nextStatus) : j).toList(),
    );
  }

  void toggleJobChecklist(String jobId, String itemId) {
    state = state.copyWith(
      jobs: state.jobs.map((j) {
        if (j.jobId != jobId) return j;
        return j.copyWith(
          checklist: j.checklist
              .map((c) => c.id == itemId ? c.copyWith(completed: !c.completed) : c)
              .toList(),
        );
      }).toList(),
    );
  }

  String? createQuotation({
    required CustomerRecord customer,
    required CountryCode country,
    required CurrencyCode currency,
    required String description,
    required int unitPriceMinor,
  }) {
    final taxRateBps = country == CountryCode.inCountry ? 1800 : 800;
    final items = [
      DocumentLineItemInput(
        id: 'li_1',
        description: description.trim(),
        quantity: 1,
        unitPriceMinor: unitPriceMinor,
        taxRateBps: taxRateBps,
      ),
    ];
    final totals = calculateDocumentTotals(country: country, lineItems: items);
    final idNum = _seq++;
    final now = DateTime.now();

    final qt = QuotationRecord(
      quotationId: 'qt_$idNum',
      quotationNumber: 'QT-${idNum.toString().padLeft(4, '0')}',
      customerId: customer.customerId,
      customerName: customer.name,
      currency: currency,
      country: country,
      lineItems: items,
      totals: totals,
      status: QuotationStatus.draft,
      createdAt: now,
      validUntil: now.add(const Duration(days: 7)),
    );
    state = state.copyWith(quotations: [qt, ...state.quotations]);
    return null;
  }

  void approveQuotation(String quotationId) {
    state = state.copyWith(
      quotations: state.quotations
          .map((q) => q.quotationId == quotationId ? q.copyWith(status: QuotationStatus.approved) : q)
          .toList(),
    );
  }

  InvoiceRecord? convertQuotationToInvoice(String quotationId) {
    final idx = state.quotations.indexWhere((q) => q.quotationId == quotationId);
    if (idx < 0) return null;
    final q = state.quotations[idx];
    if (q.status != QuotationStatus.approved) return null;

    final idNum = _seq++;
    final now = DateTime.now();
    final inv = InvoiceRecord(
      invoiceId: 'inv_$idNum',
      invoiceNumber: 'INV-${idNum.toString().padLeft(4, '0')}',
      customerId: q.customerId,
      customerName: q.customerName,
      currency: q.currency,
      country: q.country,
      lineItems: q.lineItems,
      totals: q.totals,
      amountPaidMinor: 0,
      status: InvoiceStatus.sent,
      issuedAt: now,
      dueAt: now.add(const Duration(days: 7)),
    );

    final updatedQuotes = [...state.quotations];
    updatedQuotes[idx] = q.copyWith(status: QuotationStatus.converted);
    state = state.copyWith(quotations: updatedQuotes, invoices: [inv, ...state.invoices]);
    return inv;
  }

  String? recordPayment({
    required String invoiceId,
    required int amountMinor,
    required String method,
  }) {
    final idx = state.invoices.indexWhere((i) => i.invoiceId == invoiceId);
    if (idx < 0) return 'Invoice not found';
    final inv = state.invoices[idx];
    if (amountMinor <= 0 || amountMinor > inv.amountDueMinor) {
      return 'Invalid payment amount';
    }

    final newPaid = inv.amountPaidMinor + amountMinor;
    final nextStatus =
        newPaid >= inv.totals.grandTotalMinor ? InvoiceStatus.paid : InvoiceStatus.partiallyPaid;

    final updatedInvoices = [...state.invoices];
    updatedInvoices[idx] = inv.copyWith(amountPaidMinor: newPaid, status: nextStatus);

    final pay = PaymentRecord(
      paymentId: 'pay_${_seq++}',
      invoiceId: inv.invoiceId,
      amountMinor: amountMinor,
      currency: inv.currency,
      method: method,
      paidAt: DateTime.now(),
    );

    state = state.copyWith(invoices: updatedInvoices, payments: [pay, ...state.payments]);
    return null;
  }
}

final fsmWorkspaceProvider = StateNotifierProvider<FsmWorkspaceNotifier, FsmWorkspaceState>(
  (ref) => FsmWorkspaceNotifier(),
);
