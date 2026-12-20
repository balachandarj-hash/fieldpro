'use client';

import { collection, getDocs, query, where } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import type { Business } from '@fieldpro/shared-models';
import { getFirebaseApp, getFirebaseDb } from './firebase';

export interface WorkspaceExportBundle {
  exportedAt: string;
  schemaVersion: '1.0';
  business: Business;
  collections: {
    customers: unknown[];
    technicians: unknown[];
    jobs: unknown[];
    quotations: unknown[];
    invoices: unknown[];
    payments: unknown[];
    reminders: unknown[];
  };
}

/**
 * Exports all tenant-owned Firestore records for the active workspace into a downloadable JSON bundle.
 * All queries are strictly scoped by `businessId` and enforced by `firestore.rules`.
 */
export async function exportWorkspaceDataJson(business: Business): Promise<WorkspaceExportBundle> {
  const db = getFirebaseDb();
  const bizId = business.businessId;

  const [customers, technicians, jobs, quotations, invoices, payments, reminders] =
    await Promise.all([
      getDocs(query(collection(db, 'customers'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'technicians'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'jobs'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'quotations'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'invoices'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'payments'), where('businessId', '==', bizId))),
      getDocs(query(collection(db, 'reminders'), where('businessId', '==', bizId))),
    ]);

  const bundle: WorkspaceExportBundle = {
    exportedAt: new Date().toISOString(),
    schemaVersion: '1.0',
    business,
    collections: {
      customers: customers.docs.map((d) => d.data()),
      technicians: technicians.docs.map((d) => d.data()),
      jobs: jobs.docs.map((d) => d.data()),
      quotations: quotations.docs.map((d) => d.data()),
      invoices: invoices.docs.map((d) => d.data()),
      payments: payments.docs.map((d) => d.data()),
      reminders: reminders.docs.map((d) => d.data()),
    },
  };

  if (typeof window !== 'undefined') {
    const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fieldpro-export-${bizId}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return bundle;
}

export async function requestWorkspaceDeletionClient(params: {
  businessId: string;
  confirmationPhrase: string;
  reason?: string;
}): Promise<{
  businessId: string;
  status: 'pending_deletion';
  requestedAt: string;
  scheduledPurgeAt: string;
  auditLogId: string;
}> {
  const fn = httpsCallable<
    typeof params,
    {
      businessId: string;
      status: 'pending_deletion';
      requestedAt: string;
      scheduledPurgeAt: string;
      auditLogId: string;
    }
  >(getFunctions(getFirebaseApp(), 'us-east1'), 'requestWorkspaceDeletion');
  const res = await fn(params);
  return res.data;
}
