import crypto from 'node:crypto';
import type { AuditLog, Business } from '@fieldpro/shared-models';
import { getAdminDb } from '../config.js';

export const DELETION_COOLING_OFF_DAYS = 14;

export function expectedDeletionPhrase(businessId: string): string {
  return `DELETE ${businessId}`;
}

export function validateDeletionConfirmation(businessId: string, phrase: string): void {
  const expected = expectedDeletionPhrase(businessId);
  if (phrase.trim() !== expected) {
    throw new Error(`Confirmation phrase mismatch. Type "${expected}" exactly to confirm.`);
  }
}

export interface WorkspaceDeletionReceipt {
  businessId: string;
  status: 'pending_deletion';
  requestedAt: string;
  scheduledPurgeAt: string;
  auditLogId: string;
}

/**
 * Initiates a DPDP/CCPA-compliant workspace deletion request.
 * - Transitions `businesses/{businessId}.status` to `'pending_deletion'` (blocking new operational writes while preserving reads for 14-day export).
 * - Flags any active subscription with `cancelAtPeriodEnd = true`.
 * - Records an immutable `audit_logs` entry.
 */
export async function initiateWorkspaceDeletion(params: {
  businessId: string;
  ownerUid: string;
  confirmationPhrase: string;
  reason?: string;
}): Promise<WorkspaceDeletionReceipt> {
  validateDeletionConfirmation(params.businessId, params.confirmationPhrase);

  const db = getAdminDb();
  const bizRef = db.collection('businesses').doc(params.businessId);
  const bizSnap = await bizRef.get();
  if (!bizSnap.exists) {
    throw new Error('Business workspace not found.');
  }
  const biz = bizSnap.data() as Business;
  if (biz.ownerUid !== params.ownerUid) {
    throw new Error('PERMISSION_DENIED: Only the Business Owner can request workspace deletion.');
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const purgeDate = new Date(now.getTime() + DELETION_COOLING_OFF_DAYS * 24 * 60 * 60 * 1000);
  const scheduledPurgeAt = purgeDate.toISOString();

  const auditLogId = `aud_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const audit: AuditLog = {
    logId: auditLogId,
    businessId: params.businessId,
    actorUid: params.ownerUid,
    actorRole: 'business_owner',
    action: 'compliance.workspace_deletion_requested',
    resourceType: 'business',
    resourceId: params.businessId,
    metadata: {
      reason: params.reason?.trim().slice(0, 300) || 'owner_requested',
      scheduledPurgeAt,
      coolingOffDays: DELETION_COOLING_OFF_DAYS,
    },
    createdAt: nowIso,
  };

  const batch = db.batch();
  batch.update(bizRef, {
    status: 'pending_deletion',
    updatedAt: nowIso,
  });

  const subRef = db.collection('subscriptions').doc(params.businessId);
  const subSnap = await subRef.get();
  if (subSnap.exists) {
    batch.update(subRef, {
      cancelAtPeriodEnd: true,
      canceledAt: nowIso,
      updatedAt: nowIso,
    });
  }

  batch.set(db.collection('audit_logs').doc(auditLogId), audit);
  await batch.commit();

  return {
    businessId: params.businessId,
    status: 'pending_deletion',
    requestedAt: nowIso,
    scheduledPurgeAt,
    auditLogId,
  };
}
