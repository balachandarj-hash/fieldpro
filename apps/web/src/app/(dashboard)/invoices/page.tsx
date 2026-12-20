import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function InvoicesPage() {
  return (
    <ModuleScaffold
      title="Invoices"
      subtitle="Issue tax-ready customer invoices, monitor unpaid balances, and record payments."
      phaseTarget="Phase 4"
      primaryActionLabel="+ New Invoice"
      firestoreCollection="invoices/{invoiceId}"
      capabilities={[
        'Sequential business-prefixed invoice numbers (e.g., INV-0001)',
        'Automated Overdue detection via Cloud Scheduler',
        'Partial and full payment tracking with live balance due recalculation',
        'Instant PDF download and WhatsApp/Email sharing on Web and Android',
      ]}
    />
  );
}
