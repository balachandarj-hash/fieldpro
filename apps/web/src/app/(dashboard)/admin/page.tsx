import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function AdminPage() {
  return (
    <ModuleScaffold
      title="Platform Owner Admin Console"
      subtitle="Super-Admin-only SaaS operations: MRR, India/US revenue, tenant search, pricing config, and escalated tickets."
      phaseTarget="Phase 8"
      primaryActionLabel="Update Plan Pricing"
      firestoreCollection="platform_config/* & audit_logs/*"
      capabilities={[
        'Protected by super_admin Firebase Auth custom claim and server-side audit logging',
        'Live MRR, Free vs. Pro conversion, country revenue (IN/US), churn, and payment failure KPIs',
        'Dynamic plan pricing & feature flag updates without deploying application code',
        'Business lookup, subscription event inspector, and escalated support workbench',
      ]}
    />
  );
}
