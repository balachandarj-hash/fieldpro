import type { CountryCode, DocumentLineItem } from '@fieldpro/shared-models';

export interface TaxCalculationInput {
  country: CountryCode;
  isInterstateIndia?: boolean; // true -> IGST, false -> CGST + SGST split
  lineItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBps: number;
  }>;
  discountMinor?: number;
}

export interface TaxBreakdown {
  label: string;
  amountMinor: number;
}

export interface CalculatedDocumentTotals {
  lineItems: DocumentLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  grandTotalMinor: number;
  taxBreakdown: TaxBreakdown[];
}

/**
 * Deterministic minor-unit integer arithmetic for quotations & invoices.
 * Supports India GST (CGST/SGST or IGST) and US Sales Tax without float drift.
 */
export function calculateDocumentTotals(input: TaxCalculationInput): CalculatedDocumentTotals {
  let subtotalMinor = 0;
  let rawTaxMinor = 0;

  const lineItems: DocumentLineItem[] = input.lineItems.map((item) => {
    const lineTotalMinor = Math.round(item.quantity * item.unitPriceMinor);
    subtotalMinor += lineTotalMinor;
    const itemTax = Math.round((lineTotalMinor * item.taxRateBps) / 10_000);
    rawTaxMinor += itemTax;
    return {
      ...item,
      lineTotalMinor,
    };
  });

  const discountMinor = Math.max(0, Math.min(input.discountMinor ?? 0, subtotalMinor));
  // Pro-rate tax proportionally if a document-level discount is applied
  const taxableRatio = subtotalMinor > 0 ? (subtotalMinor - discountMinor) / subtotalMinor : 1;
  const taxTotalMinor = Math.round(rawTaxMinor * taxableRatio);
  const grandTotalMinor = subtotalMinor - discountMinor + taxTotalMinor;

  const taxBreakdown: TaxBreakdown[] = [];
  if (taxTotalMinor > 0) {
    if (input.country === 'IN') {
      if (input.isInterstateIndia) {
        taxBreakdown.push({ label: 'IGST', amountMinor: taxTotalMinor });
      } else {
        const cgst = Math.floor(taxTotalMinor / 2);
        const sgst = taxTotalMinor - cgst;
        taxBreakdown.push({ label: 'CGST', amountMinor: cgst });
        taxBreakdown.push({ label: 'SGST', amountMinor: sgst });
      }
    } else {
      taxBreakdown.push({ label: 'Sales Tax', amountMinor: taxTotalMinor });
    }
  }

  return {
    lineItems,
    subtotalMinor,
    discountMinor,
    taxTotalMinor,
    grandTotalMinor,
    taxBreakdown,
  };
}
