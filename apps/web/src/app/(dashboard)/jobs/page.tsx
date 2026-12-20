import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function JobsPage() {
  return (
    <ModuleScaffold
      title="Service Job Management"
      subtitle="Create work orders, assign technicians, inspect checklists, and review before/after service photos."
      phaseTarget="Phase 4"
      primaryActionLabel="+ Create Service Job"
      firestoreCollection="jobs/{jobId}"
      capabilities={[
        'Deterministic status workflow: Scheduled → En Route → In Progress → Completed',
        'Technician assignment with real-time Android push notifications',
        'Before & after service photo galleries stored in tenant-isolated Firebase Storage',
        'One-click transition from completed job to quotation or tax invoice',
      ]}
    />
  );
}
