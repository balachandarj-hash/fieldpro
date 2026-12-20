import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function ReportsPage() {
  return (
    <ModuleScaffold
      title="Business Reports"
      subtitle="Analyze monthly revenue, job completion volume, quotation conversion, and overdue aging."
      phaseTarget="Phase 4 & 6"
      primaryActionLabel="Export Report CSV"
      firestoreCollection="invoices, payments, jobs (businessId scoped)"
      capabilities={[
        'Monthly revenue and collected payments summary in INR or USD',
        'Job volume breakdown by HVAC service category and assigned technician',
        'Quotation approval and invoice conversion funnel metrics',
        'Detailed Pro analytics and scheduled exports gated by server entitlements',
      ]}
    />
  );
}
