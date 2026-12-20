'use client';

import { jsPDF } from 'jspdf';
import type { Business, Invoice, Quotation } from '@fieldpro/shared-models';
import { calculateDocumentTotals, formatMoney } from '@fieldpro/business-rules';

function formatPdfMoney(amountMinor: number, currency: 'INR' | 'USD'): string {
  // jsPDF standard Helvetica font renders "Rs." cleanly for INR without custom TTF glyph issues
  if (currency === 'INR') {
    const val = (amountMinor / 100).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    return `INR ${val}`;
  }
  return formatMoney(amountMinor, currency);
}

function renderDocumentPdf(params: {
  kind: 'QUOTATION' | 'INVOICE';
  business: Business;
  documentNumber: string;
  customerName: string;
  dateLabel: string;
  dateValue: string;
  secondaryDateLabel: string;
  secondaryDateValue: string;
  status: string;
  currency: 'INR' | 'USD';
  lineItems: Quotation['lineItems'];
  discountMinor: number;
  amountPaidMinor?: number;
  amountDueMinor?: number;
  notes?: string | null;
}) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const totals = calculateDocumentTotals({
    country: params.business.country,
    lineItems: params.lineItems,
    discountMinor: params.discountMinor,
  });

  // Brand Header Band
  doc.setFillColor(15, 23, 42); // Deep Navy #0F172A
  doc.rect(0, 0, 595, 92, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(params.business.name, 40, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${params.business.address.line1}, ${params.business.address.city}, ${params.business.address.state} ${params.business.address.postalCode}`,
    40,
    60,
  );
  doc.text(`${params.business.email}  |  ${params.business.phone}`, 40, 74);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(params.kind, 555, 42, { align: 'right' });
  doc.setFontSize(10);
  doc.text(`#${params.documentNumber}`, 555, 60, { align: 'right' });
  if (params.business.taxSettings.taxId) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `${params.business.taxSettings.taxLabel} ID: ${params.business.taxSettings.taxId}`,
      555,
      74,
      { align: 'right' },
    );
  }

  // Customer & Meta Block
  doc.setTextColor(15, 23, 42);
  let y = 122;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('BILL TO', 40, y);
  doc.text('DETAILS', 360, y);

  y += 16;
  doc.setFont('helvetica', 'normal');
  doc.text(params.customerName, 40, y);
  doc.text(`${params.dateLabel}: ${params.dateValue.slice(0, 10)}`, 360, y);

  y += 15;
  doc.text(`${params.secondaryDateLabel}: ${params.secondaryDateValue.slice(0, 10)}`, 360, y);
  y += 15;
  doc.text(`Status: ${params.status.toUpperCase()}`, 360, y);

  // Line Items Table Header
  y += 28;
  doc.setFillColor(241, 245, 249);
  doc.rect(40, y - 14, 515, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('Description', 48, y + 2);
  doc.text('Qty', 310, y + 2, { align: 'right' });
  doc.text('Unit Price', 400, y + 2, { align: 'right' });
  doc.text('Tax %', 460, y + 2, { align: 'right' });
  doc.text('Line Total', 547, y + 2, { align: 'right' });

  y += 24;
  doc.setFont('helvetica', 'normal');
  for (const item of totals.lineItems) {
    doc.text(item.description.slice(0, 48), 48, y);
    doc.text(String(item.quantity), 310, y, { align: 'right' });
    doc.text(formatPdfMoney(item.unitPriceMinor, params.currency), 400, y, { align: 'right' });
    doc.text(`${(item.taxRateBps / 100).toFixed(2)}%`, 460, y, { align: 'right' });
    doc.text(formatPdfMoney(item.lineTotalMinor, params.currency), 547, y, { align: 'right' });
    doc.setDrawColor(226, 232, 240);
    doc.line(40, y + 7, 555, y + 7);
    y += 22;
  }

  // Totals Summary
  y += 14;
  const addSummaryRow = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9.5);
    doc.text(label, 380, y);
    doc.text(val, 547, y, { align: 'right' });
    y += 18;
  };

  addSummaryRow('Subtotal', formatPdfMoney(totals.subtotalMinor, params.currency));
  if (totals.discountMinor > 0) {
    addSummaryRow('Discount', `-${formatPdfMoney(totals.discountMinor, params.currency)}`);
  }
  for (const tb of totals.taxBreakdown) {
    addSummaryRow(tb.label, formatPdfMoney(tb.amountMinor, params.currency));
  }
  addSummaryRow('Grand Total', formatPdfMoney(totals.grandTotalMinor, params.currency), true);

  if (typeof params.amountPaidMinor === 'number' && typeof params.amountDueMinor === 'number') {
    addSummaryRow('Amount Paid', formatPdfMoney(params.amountPaidMinor, params.currency));
    addSummaryRow('Balance Due', formatPdfMoney(params.amountDueMinor, params.currency), true);
  }

  if (params.notes) {
    y += 14;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Notes:', 40, y);
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.text(params.notes.slice(0, 240), 40, y, { maxWidth: 515 });
  }

  // Footer
  const footerText =
    params.business.entitlements.customBranding && params.business.documentSettings.footerNotes
      ? params.business.documentSettings.footerNotes
      : 'Generated with FieldPro — Field Service Management Platform';
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(footerText.slice(0, 120), 40, 800);

  doc.save(`${params.documentNumber}.pdf`);
}

export function downloadQuotationPdf(business: Business, quotation: Quotation): void {
  renderDocumentPdf({
    kind: 'QUOTATION',
    business,
    documentNumber: quotation.quotationNumber,
    customerName: quotation.customerNameSnapshot,
    dateLabel: 'Created',
    dateValue: quotation.createdAt,
    secondaryDateLabel: 'Valid Until',
    secondaryDateValue: quotation.validUntil,
    status: quotation.status,
    currency: quotation.currency,
    lineItems: quotation.lineItems,
    discountMinor: quotation.discountMinor,
    notes: quotation.notes,
  });
}

export function downloadInvoicePdf(business: Business, invoice: Invoice): void {
  renderDocumentPdf({
    kind: 'INVOICE',
    business,
    documentNumber: invoice.invoiceNumber,
    customerName: invoice.customerNameSnapshot,
    dateLabel: 'Issued',
    dateValue: invoice.issuedAt,
    secondaryDateLabel: 'Due Date',
    secondaryDateValue: invoice.dueAt,
    status: invoice.status,
    currency: invoice.currency,
    lineItems: invoice.lineItems,
    discountMinor: invoice.discountMinor,
    amountPaidMinor: invoice.amountPaidMinor,
    amountDueMinor: invoice.amountDueMinor,
    notes: invoice.notes,
  });
}
