import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function TechniciansPage() {
  return (
    <ModuleScaffold
      title="Technician Management"
      subtitle="Invite field technicians and admins with strict role-based access control."
      phaseTarget="Phase 4"
      primaryActionLabel="+ Invite Technician"
      firestoreCollection="technicians/{technicianId} & memberships/{businessId}_{uid}"
      capabilities={[
        'Email invitation flow provisioning tenant-isolated membership records',
        'Role scoping: Business Owner, Business Admin, and Technician',
        'Skill tags (Split AC, VRF, Ductwork) and live availability status',
        'Seat limits enforced server-side according to active Free/Pro subscription',
      ]}
    />
  );
}
