import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { provisionBusinessWorkspace } from './services/onboarding.js';
import { inviteTeamMember } from './services/membership.js';

export const completeBusinessOnboarding = onCall(
  { region: 'us-east1', enforceAppCheck: false },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'You must be signed in to complete onboarding.');
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError(
        'failed-precondition',
        'Please verify your email address before creating a business workspace.',
      );
    }

    const email = request.auth.token.email ?? '';
    const displayName =
      (request.auth.token.name as string | undefined) ?? email.split('@')[0] ?? 'Owner';

    try {
      const bundle = await provisionBusinessWorkspace({
        uid: request.auth.uid,
        userEmail: email,
        displayName,
        rawPayload: request.data,
      });

      return {
        businessId: bundle.business.businessId,
        membershipId: bundle.membership.membershipId,
        planId: bundle.subscription.planId,
        currency: bundle.business.currency,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Onboarding failed';
      throw new HttpsError('invalid-argument', msg);
    }
  },
);

export const inviteBusinessMember = onCall(
  { region: 'us-east1', enforceAppCheck: false },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Authentication required.');
    }
    if (request.auth.token.email_verified !== true) {
      throw new HttpsError('failed-precondition', 'Verified email required.');
    }

    const { businessId, inviteeEmail, inviteeName, role } = (request.data ?? {}) as {
      businessId?: string;
      inviteeEmail?: string;
      inviteeName?: string;
      role?: 'business_admin' | 'technician';
    };

    if (!businessId || !inviteeEmail || !inviteeName || (role !== 'business_admin' && role !== 'technician')) {
      throw new HttpsError('invalid-argument', 'Missing or invalid invitation parameters.');
    }

    try {
      return await inviteTeamMember({
        businessId,
        inviterUid: request.auth.uid,
        inviteeEmail,
        inviteeName,
        role,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invite failed';
      if (msg.startsWith('PERMISSION_DENIED')) {
        throw new HttpsError('permission-denied', msg);
      }
      if (msg.startsWith('QUOTA_EXCEEDED')) {
        throw new HttpsError('resource-exhausted', msg);
      }
      throw new HttpsError('invalid-argument', msg);
    }
  },
);
