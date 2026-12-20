import type { InvoiceStatus, JobStatus, QuotationStatus } from '@fieldpro/shared-models';

const JOB_TRANSITIONS: Record<JobStatus, readonly JobStatus[]> = {
  scheduled: ['en_route', 'in_progress', 'canceled'],
  en_route: ['in_progress', 'scheduled', 'canceled'],
  in_progress: ['completed', 'canceled'],
  completed: [],
  canceled: ['scheduled'],
};

const QUOTATION_TRANSITIONS: Record<QuotationStatus, readonly QuotationStatus[]> = {
  draft: ['sent', 'approved', 'rejected'],
  sent: ['approved', 'rejected', 'expired'],
  approved: ['converted'],
  rejected: ['draft'],
  expired: ['draft'],
  converted: [],
};

const INVOICE_TRANSITIONS: Record<InvoiceStatus, readonly InvoiceStatus[]> = {
  draft: ['sent', 'void'],
  sent: ['partially_paid', 'paid', 'overdue', 'void'],
  partially_paid: ['paid', 'overdue', 'void'],
  overdue: ['partially_paid', 'paid', 'void'],
  paid: [],
  void: [],
};

export function canTransitionJobStatus(from: JobStatus, to: JobStatus): boolean {
  return JOB_TRANSITIONS[from].includes(to);
}

export function canTransitionQuotationStatus(from: QuotationStatus, to: QuotationStatus): boolean {
  return QUOTATION_TRANSITIONS[from].includes(to);
}

export function canTransitionInvoiceStatus(from: InvoiceStatus, to: InvoiceStatus): boolean {
  return INVOICE_TRANSITIONS[from].includes(to);
}

export function computeInvoiceStatusFromPayment(
  grandTotalMinor: number,
  amountPaidMinor: number,
  isPastDue: boolean,
): InvoiceStatus {
  if (amountPaidMinor >= grandTotalMinor && grandTotalMinor > 0) {
    return 'paid';
  }
  if (amountPaidMinor > 0) {
    return 'partially_paid';
  }
  return isPastDue ? 'overdue' : 'sent';
}
