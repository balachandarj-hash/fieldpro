import crypto from 'node:crypto';
import type { BusinessRole, Membership } from '@fieldpro/shared-models';
import { evaluateQuota } from '@fieldpro/business-rules';
import { getAdminDb } from '../config.js';

export interface InviteMemberInput {
  businessId: string;
  inviterUid: string;
  inviteeEmail: string;
  inviteeName: string;
  role: Exclude<BusinessRole, 'business_owner'>;
}

/**
 * Verifies inviter RBAC and active technician seat quota before creating a pending membership.
 */
export async function inviteTeamMember(input: InviteMemberInput): Promise<Membership> {
  const db = getAdminDb();
  const inviterMembershipId = `${input.businessId}_${input.inviterUid}`;
  const nowIso = new Date().toISOString();

  return db.runTransaction(async (tx) => {
    const inviterSnap = await tx.get(db.collection('memberships').doc(inviterMembershipId));
    if (!inviterSnap.exists) {
      throw new Error('PERMISSION_DENIED: Caller is not a member of this business.');
    }
    const inviterData = inviterSnap.data() as Membership;
    if (
      inviterData.status !== 'active' ||
      (inviterData.role !== 'business_owner' && inviterData.role !== 'business_admin')
    ) {
      throw new Error('PERMISSION_DENIED: Only owners or admins can invite team members.');
    }
    if (inviterData.role === 'business_admin' && input.role !== 'technician') {
      throw new Error('PERMISSION_DENIED: Business admins can only invite technicians.');
    }

    const bizRef = db.collection('businesses').doc(input.businessId);
    const bizSnap = await tx.get(bizRef);
    if (!bizSnap.exists) {
      throw new Error('NOT_FOUND: Business workspace not found.');
    }
    const bizData = bizSnap.data()!;
    const quota = evaluateQuota('technicians', bizData.entitlements, bizData.usage);
    if (!quota.allowed) {
      throw new Error(`QUOTA_EXCEEDED: ${quota.reason}`);
    }

    const placeholderUid = `invited_${crypto.randomBytes(6).toString('hex')}`;
    const membershipId = `${input.businessId}_${placeholderUid}`;
    const membership: Membership = {
      membershipId,
      businessId: input.businessId,
      uid: placeholderUid,
      email: input.inviteeEmail.toLowerCase().trim(),
      displayName: input.inviteeName.trim(),
      role: input.role,
      status: 'invited',
      technicianId: null,
      invitedByUid: input.inviterUid,
      joinedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    tx.set(db.collection('memberships').doc(membershipId), membership);
    tx.set(db.collection('audit_logs').doc(`aud_${crypto.randomBytes(8).toString('hex')}`), {
      logId: `aud_${crypto.randomBytes(8).toString('hex')}`,
      businessId: input.businessId,
      actorUid: input.inviterUid,
      actorRole: inviterData.role,
      action: 'member.invited',
      resourceType: 'membership',
      resourceId: membershipId,
      metadata: { role: input.role, inviteeEmail: membership.email },
      ipHash: null,
      createdAt: nowIso,
    });

    return membership;
  });
}
