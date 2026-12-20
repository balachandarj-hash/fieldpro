import 'dart:typed_data';
import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;
import '../../core/models/domain_models.dart';

String _pdfMoney(int minor, CurrencyCode currency) {
  final major = (minor / 100.0).toStringAsFixed(2);
  return currency == CurrencyCode.inr ? 'INR $major' : '\$$major';
}

/// Generates a crisp A4 PDF quotation or invoice document with GST / Sales Tax breakdown.
Future<Uint8List> buildFieldProDocumentPdf({
  required String documentKind, // 'QUOTATION' | 'INVOICE'
  required String businessName,
  required String documentNumber,
  required String customerName,
  required CurrencyCode currency,
  required List<DocumentLineItemInput> lineItems,
  required CalculatedDocumentTotals totals,
  int? amountPaidMinor,
  int? amountDueMinor,
}) async {
  final pdf = pw.Document();

  pdf.addPage(
    pw.Page(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.all(32),
      build: (context) {
        return pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Container(
              padding: const pw.EdgeInsets.all(16),
              color: PdfColor.fromInt(0xFF0F172A),
              child: pw.Row(
                mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
                children: [
                  pw.Text(
                    businessName,
                    style: pw.TextStyle(
                      color: PdfColors.white,
                      fontSize: 18,
                      fontWeight: pw.FontWeight.bold,
                    ),
                  ),
                  pw.Column(
                    crossAxisAlignment: pw.CrossAxisAlignment.end,
                    children: [
                      pw.Text(
                        documentKind,
                        style: pw.TextStyle(
                          color: PdfColors.white,
                          fontSize: 15,
                          fontWeight: pw.FontWeight.bold,
                        ),
                      ),
                      pw.Text(
                        '#$documentNumber',
                        style: const pw.TextStyle(color: PdfColors.grey300, fontSize: 10),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            pw.SizedBox(height: 18),
            pw.Text('Bill To: $customerName', style: pw.TextStyle(fontWeight: pw.FontWeight.bold)),
            pw.SizedBox(height: 16),
            pw.TableHelper.fromTextArray(
              headers: const ['Description', 'Qty', 'Unit Price', 'Tax %'],
              data: lineItems
                  .map(
                    (item) => [
                      item.description,
                      item.quantity.toStringAsFixed(0),
                      _pdfMoney(item.unitPriceMinor, currency),
                      '${(item.taxRateBps / 100).toStringAsFixed(2)}%',
                    ],
                  )
                  .toList(),
            ),
            pw.SizedBox(height: 18),
            pw.Align(
              alignment: pw.Alignment.centerRight,
              child: pw.Column(
                crossAxisAlignment: pw.CrossAxisAlignment.end,
                children: [
                  pw.Text('Subtotal: ${_pdfMoney(totals.subtotalMinor, currency)}'),
                  ...totals.taxBreakdown.map(
                    (tb) => pw.Text('${tb.label}: ${_pdfMoney(tb.amountMinor, currency)}'),
                  ),
                  pw.SizedBox(height: 4),
                  pw.Text(
                    'Grand Total: ${_pdfMoney(totals.grandTotalMinor, currency)}',
                    style: pw.TextStyle(fontWeight: pw.FontWeight.bold, fontSize: 13),
                  ),
                  if (amountPaidMinor != null && amountDueMinor != null) ...[
                    pw.Text('Paid: ${_pdfMoney(amountPaidMinor, currency)}'),
                    pw.Text(
                      'Balance Due: ${_pdfMoney(amountDueMinor, currency)}',
                      style: pw.TextStyle(fontWeight: pw.FontWeight.bold),
                    ),
                  ],
                ],
              ),
            ),
          ],
        );
      },
    ),
  );

  return pdf.save();
}
