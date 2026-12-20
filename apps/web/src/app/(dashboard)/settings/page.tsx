import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function SettingsPage() {
  return (
    <ModuleScaffold
      title="Business Settings"
      subtitle="Configure business profile, tax ID, PDF branding, invoice numbering, and privacy exports."
      phaseTarget="Phase 3 & 4"
      primaryActionLabel="Save Changes"
      firestoreCollection="businesses/{businessId}"
      capabilities={[
        'Business identity, address, country, currency, and timezone configuration',
        'India GSTIN / US Tax ID and default tax rate (basis points)',
        'Custom logo upload and PDF footer notes (Pro entitlement)',
        'Self-service DPDP/CCPA data export and workspace deletion controls',
      ]}
    />
  );
}
