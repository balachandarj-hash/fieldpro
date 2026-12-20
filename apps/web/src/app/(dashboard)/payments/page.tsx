import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function PaymentsPage() {
  return (
    <ModuleScaffold
      title="Customer Payments"
      subtitle="Track Cash, UPI, Bank Transfer, Card, and Check payments recorded against invoices."
      phaseTarget="Phase 4"
      primaryActionLabel="+ Record Payment"
      firestoreCollection="payments/{paymentId}"
      capabilities={[
        'Supports INR & USD customer payment methods (UPI, Cash, Card, Bank, Check)',
        'Atomic invoice balance update and status transition to Paid / Partially Paid',
        'Reference number logging and date-range CSV export',
        'Immutable financial audit trail linked to recording user UID',
      ]}
    />
  );
}
