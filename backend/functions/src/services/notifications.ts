import crypto from 'node:crypto';
import { getMessaging } from 'firebase-admin/messaging';
import type {
  AppNotification,
  Invoice,
  NotificationCategory,
  Reminder,
  ServiceJob,
} from '@fieldpro/shared-models';
import { getAdminApp, getAdminDb } from '../config.js';

export function buildNotificationDoc(params: {
  businessId: string;
  recipientUid: string;
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink: string;
  pushDispatched: boolean;
  notificationId?: string;
  now?: Date;
}): AppNotification {
  const nowIso = (params.now ?? new Date()).toISOString();
  const notificationId =
    params.notificationId ?? `ntf_${crypto.randomBytes(8).toString('hex')}`;
  return {
    notificationId,
    businessId: params.businessId,
    recipientUid: params.recipientUid,
    category: params.category,
    title: params.title.slice(0, 140),
    body: params.body.slice(0, 500),
    deepLink: params.deepLink.slice(0, 200),
    isRead: false,
    readAt: null,
    pushDispatched: params.pushDispatched,
    createdAt: nowIso,
  };
}

export interface JobEventNotificationIntent {
  recipientUid: string;
  title: string;
  body: string;
  deepLink: string;
  androidChannelId: 'job_assignments';
}

/**
 * Pure detector determining which notification(s) should be emitted when a ServiceJob changes.
 */
export function detectJobNotificationIntents(params: {
  before: ServiceJob | null;
  after: ServiceJob | null;
  businessOwnerUid: string;
}): JobEventNotificationIntent[] {
  const { before, after, businessOwnerUid } = params;
  if (!after) return [];

  const intents: JobEventNotificationIntent[] = [];
  const prevTechUid = before?.assignedTechnicianUid ?? null;
  const nextTechUid = after.assignedTechnicianUid ?? null;

  // Newly assigned or reassigned technician
  if (nextTechUid && nextTechUid !== prevTechUid) {
    intents.push({
      recipientUid: nextTechUid,
      title: `New Job Assigned: ${after.jobNumber}`,
      body: `${after.title} for ${after.customerNameSnapshot} (${after.serviceAddressSnapshot})`,
      deepLink: `/jobs/${after.jobId}`,
      androidChannelId: 'job_assignments',
    });
  }

  // Job completed -> notify business owner (if owner didn't mark it themselves as sole tech)
  if (before && before.status !== 'completed' && after.status === 'completed') {
    intents.push({
      recipientUid: businessOwnerUid,
      title: `Job Completed: ${after.jobNumber}`,
      body: `${after.title} for ${after.customerNameSnapshot} is ready for invoicing.`,
      deepLink: `/jobs/${after.jobId}`,
      androidChannelId: 'job_assignments',
    });
  }

  return intents;
}

/**
 * Pure helper identifying unpaid invoices that have crossed dueAt.
 */
export function isInvoicePastDue(invoice: Invoice, now: Date): boolean {
  if (invoice.status !== 'sent' && invoice.status !== 'partially_paid') {
    return false;
  }
  if (invoice.amountDueMinor <= 0) {
    return false;
  }
  return new Date(invoice.dueAt).getTime() < now.getTime();
}

export async function dispatchPushToUser(params: {
  uid: string;
  title: string;
  body: string;
  deepLink: string;
  channelId: 'job_assignments' | 'reminders' | 'billing_alerts' | 'support_updates';
}): Promise<{ sentCount: number; prunedTokens: number }> {
  const db = getAdminDb();
  const userRef = db.collection('users').doc(params.uid);
  const userSnap = await userRef.get();
  if (!userSnap.exists) {
    return { sentCount: 0, prunedTokens: 0 };
  }

  const tokens = (userSnap.data()?.fcmTokens as string[] | undefined) ?? [];
  if (tokens.length === 0) {
    return { sentCount: 0, prunedTokens: 0 };
  }

  const messaging = getMessaging(getAdminApp());
  const response = await messaging.sendEachForMulticast({
    tokens,
    notification: {
      title: params.title,
      body: params.body,
    },
    data: {
      deepLink: params.deepLink,
      channelId: params.channelId,
    },
    android: {
      priority: 'high',
      notification: {
        channelId: params.channelId,
      },
    },
  });

  const invalidTokens = new Set<string>();
  response.responses.forEach((res, idx) => {
    if (!res.success) {
      const code = res.error?.code ?? '';
      if (
        code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
      ) {
        const bad = tokens[idx];
        if (bad) invalidTokens.add(bad);
      }
    }
  });

  if (invalidTokens.size > 0) {
    const remaining = tokens.filter((t) => !invalidTokens.has(t));
    await userRef.update({
      fcmTokens: remaining,
      updatedAt: new Date().toISOString(),
    });
  }

  return { sentCount: response.successCount, prunedTokens: invalidTokens.size };
}

export async function dispatchDueRemindersNow(now = new Date()): Promise<number> {
  const db = getAdminDb();
  const nowIso = now.toISOString();
  const snap = await db
    .collection('reminders')
    .where('status', '==', 'pending')
    .where('dueAt', '<=', nowIso)
    .limit(100)
    .get();

  let dispatched = 0;
  for (const docSnap of snap.docs) {
    const reminder = docSnap.data() as Reminder;
    const wantsPush = reminder.channels.includes('push');
    let pushSent = false;

    if (wantsPush) {
      const pushRes = await dispatchPushToUser({
        uid: reminder.assignedUid,
        title: reminder.title,
        body: reminder.message,
        deepLink: reminder.jobId
          ? `/jobs/${reminder.jobId}`
          : reminder.invoiceId
            ? `/invoices/${reminder.invoiceId}`
            : '/notifications',
        channelId: 'reminders',
      });
      pushSent = pushRes.sentCount > 0;
    }

    const notification = buildNotificationDoc({
      businessId: reminder.businessId,
      recipientUid: reminder.assignedUid,
      category: 'reminder',
      title: reminder.title,
      body: reminder.message,
      deepLink: reminder.jobId ? `/jobs/${reminder.jobId}` : '/notifications',
      pushDispatched: pushSent,
      now,
    });

    const batch = db.batch();
    batch.set(db.collection('notifications').doc(notification.notificationId), notification);
    batch.update(docSnap.ref, {
      status: 'sent',
      sentAt: nowIso,
      updatedAt: nowIso,
    });
    await batch.commit();
    dispatched += 1;
  }

  return dispatched;
}

export async function sweepOverdueInvoicesNow(now = new Date()): Promise<number> {
  const db = getAdminDb();
  const nowIso = now.toISOString();
  const snap = await db
    .collection('invoices')
    .where('status', 'in', ['sent', 'partially_paid'])
    .where('dueAt', '<', nowIso)
    .limit(100)
    .get();

  let markedCount = 0;
  for (const docSnap of snap.docs) {
    const inv = docSnap.data() as Invoice;
    if (!isInvoicePastDue(inv, now)) continue;

    const bizSnap = await db.collection('businesses').doc(inv.businessId).get();
    const ownerUid = (bizSnap.data()?.ownerUid as string | undefined) ?? inv.createdByUid;

    const notification = buildNotificationDoc({
      businessId: inv.businessId,
      recipientUid: ownerUid,
      category: 'invoice',
      title: `Overdue Invoice: ${inv.invoiceNumber}`,
      body: `Payment from ${inv.customerNameSnapshot} is past due.`,
      deepLink: '/invoices',
      pushDispatched: false,
      now,
    });

    const batch = db.batch();
    batch.update(docSnap.ref, {
      status: 'overdue',
      updatedAt: nowIso,
    });
    batch.set(db.collection('notifications').doc(notification.notificationId), notification);
    await batch.commit();
    markedCount += 1;
  }

  return markedCount;
}
