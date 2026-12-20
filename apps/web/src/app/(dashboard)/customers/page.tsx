import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function CustomersPage() {
  return (
    <ModuleScaffold
      title="Customer Management"
      subtitle="Manage residential and commercial contacts, HVAC equipment profiles, and service history."
      phaseTarget="Phase 4"
      primaryActionLabel="+ Add Customer"
      firestoreCollection="customers/{customerId}"
      capabilities={[
        'Residential & commercial customer profiles with multi-field search',
        'HVAC equipment tracking (brand, tonnage, model, serial number)',
        'Complete service job, quotation, and invoice history per customer',
        'Server-enforced Free plan quota (25 customers) with contextual Pro upgrade prompt',
      ]}
    />
  );
}
