import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import type { ServiceJob } from '@fieldpro/shared-models';
import { DEFAULT_DATABASE_ID, getAdminDb } from './config.js';
import { provisionBusinessWorkspace } from './services/onboarding.js';
import { inviteTeamMember } from './services/membership.js';
import {
  buildNotificationDoc,
  detectJobNotificationIntents,
  dispatchDueRemindersNow,
  dispatchPushToUser,
  sweepOverdueInvoicesNow,
} from './services/notifications.js';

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

    if (
      !businessId ||
      !inviteeEmail ||
      !inviteeName ||
      (role !== 'business_admin' && role !== 'technician')
    ) {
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

export const onServiceJobWritten = onDocumentWritten(
  {
    region: 'us-east1',
    database: DEFAULT_DATABASE_ID,
    document: 'jobs/{jobId}',
  },
  async (event) => {
    const before = (event.data?.before.data() as ServiceJob | undefined) ?? null;
    const after = (event.data?.after.data() as ServiceJob | undefined) ?? null;
    if (!after) return;

    const db = getAdminDb();
    const bizSnap = await db.collection('businesses').doc(after.businessId).get();
    const ownerUid = (bizSnap.data()?.ownerUid as string | undefined) ?? after.createdByUid;

    const intents = detectJobNotificationIntents({
      before,
      after,
      businessOwnerUid: ownerUid,
    });

    for (const intent of intents) {
      const pushRes = await dispatchPushToUser({
        uid: intent.recipientUid,
        title: intent.title,
        body: intent.body,
        deepLink: intent.deepLink,
        channelId: intent.androidChannelId,
      });

      const ntf = buildNotificationDoc({
        businessId: after.businessId,
        recipientUid: intent.recipientUid,
        category: 'job',
        title: intent.title,
        body: intent.body,
        deepLink: intent.deepLink,
        pushDispatched: pushRes.sentCount > 0,
      });

      await db.collection('notifications').doc(ntf.notificationId).set(ntf);
    }
  },
);

export const dispatchDueReminders = onSchedule(
  {
    region: 'us-east1',
    schedule: 'every 15 minutes',
  },
  async () => {
    await dispatchDueRemindersNow(new Date());
  },
);

export const sweepOverdueInvoices = onSchedule(
  {
    region: 'us-east1',
    schedule: '0 6 * * *',
    timeZone: 'UTC',
  },
  async () => {
    await sweepOverdueInvoicesNow(new Date());
  },
);
