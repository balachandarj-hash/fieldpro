import 'package:flutter_test/flutter_test.dart';
import 'package:fieldpro_mobile/core/models/domain_models.dart';
import 'package:fieldpro_mobile/features/fsm/fsm_state.dart';
import 'package:fieldpro_mobile/features/fsm/pdf_document_builder.dart';

void main() {
  test('Full Android FSM lifecycle: customer -> job -> quotation -> invoice -> payment -> PDF', () async {
    final notifier = FsmWorkspaceNotifier();

    final custErr = notifier.addCustomer(
      name: 'Arun Kumar',
      phone: '+919840012345',
      city: 'Chennai',
      addressLine: '14 Anna Nagar',
      customerType: 'residential',
      equipmentSummary: 'Daikin 1.5T Split AC',
    );
    expect(custErr, isNull);
    expect(notifier.state.customers.length, 1);

    final customer = notifier.state.customers.first;
    final jobErr = notifier.addJob(
      customer: customer,
      title: 'Split AC Gas Refill',
      category: 'Gas Refill',
    );
    expect(jobErr, isNull);
    expect(notifier.state.jobs.length, 1);

    notifier.advanceJobStatus(notifier.state.jobs.first.jobId, JobStatus.inProgress);
    expect(notifier.state.jobs.first.status, JobStatus.inProgress);

    notifier.createQuotation(
      customer: customer,
      country: CountryCode.inCountry,
      currency: CurrencyCode.inr,
      description: 'R32 Gas Refill & Service',
      unitPriceMinor: 250000,
    );
    expect(notifier.state.quotations.length, 1);
    final qt = notifier.state.quotations.first;
    expect(qt.totals.grandTotalMinor, 295000); // ₹2,500 + 18% GST = ₹2,950

    notifier.approveQuotation(qt.quotationId);
    final invoice = notifier.convertQuotationToInvoice(qt.quotationId);
    expect(invoice, isNotNull);
    expect(invoice!.amountDueMinor, 295000);

    final payErr = notifier.recordPayment(
      invoiceId: invoice.invoiceId,
      amountMinor: 295000,
      method: 'upi',
    );
    expect(payErr, isNull);
    expect(notifier.state.invoices.first.status, InvoiceStatus.paid);
    expect(notifier.state.invoices.first.amountDueMinor, 0);

    final pdfBytes = await buildFieldProDocumentPdf(
      documentKind: 'INVOICE',
      businessName: 'CoolAir Chennai',
      documentNumber: invoice.invoiceNumber,
      customerName: invoice.customerName,
      currency: invoice.currency,
      lineItems: invoice.lineItems,
      totals: invoice.totals,
      amountPaidMinor: 295000,
      amountDueMinor: 0,
    );
    expect(pdfBytes.length, greaterThan(500));
  });
}
