import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function QuotationsPage() {
  return (
    <ModuleScaffold
      title="Quotations"
      subtitle="Generate itemized HVAC estimates with GST / Sales Tax calculation and PDF sharing."
      phaseTarget="Phase 4"
      primaryActionLabel="+ New Quotation"
      firestoreCollection="quotations/{quotationId}"
      capabilities={[
        'Integer minor-unit tax calculation (CGST/SGST/IGST or US Sales Tax)',
        'Canonical server-generated PDFs with Pro custom business branding',
        'Track Draft, Sent, Approved, Rejected, Expired, and Converted states',
        'One-click Convert to Invoice preserving all line items and customer snapshots',
      ]}
    />
  );
}
