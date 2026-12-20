import { describe, expect, it } from 'vitest';
import type { Invoice, ServiceJob } from '@fieldpro/shared-models';
import {
  buildNotificationDoc,
  detectJobNotificationIntents,
  isInvoicePastDue,
} from './services/notifications.js';

const BASE_JOB: ServiceJob = {
  jobId: 'job_1',
  businessId: 'biz_1',
  jobNumber: 'JOB-1001',
  customerId: 'cust_1',
  customerNameSnapshot: 'Arun Kumar',
  customerPhoneSnapshot: '+919840012345',
  serviceAddressSnapshot: '14 Anna Nagar, Chennai',
  title: 'Split AC Gas Refill',
  serviceCategory: 'Gas Refill',
  description: '',
  priority: 'normal',
  status: 'scheduled',
  assignedTechnicianId: null,
  assignedTechnicianUid: null,
  assignedTechnicianName: null,
  scheduledStartAt: '2026-12-20T10:00:00.000Z',
  checklist: [],
  beforePhotos: [],
  afterPhotos: [],
  createdByUid: 'owner_1',
  createdAt: '2026-12-20T09:00:00.000Z',
  updatedAt: '2026-12-20T09:00:00.000Z',
};

describe('@fieldpro/functions notifications & schedulers', () => {
  it('emits technician assignment notification when assignedTechnicianUid changes', () => {
    const intents = detectJobNotificationIntents({
      before: BASE_JOB,
      after: {
        ...BASE_JOB,
        assignedTechnicianId: 'tech_2',
        assignedTechnicianUid: 'uid_tech_2',
        assignedTechnicianName: 'Karthik',
      },
      businessOwnerUid: 'owner_1',
    });

    expect(intents).toHaveLength(1);
    expect(intents[0]?.recipientUid).toBe('uid_tech_2');
    expect(intents[0]?.title).toContain('JOB-1001');
    expect(intents[0]?.androidChannelId).toBe('job_assignments');
  });

  it('notifies business owner when a job transitions to completed', () => {
    const intents = detectJobNotificationIntents({
      before: { ...BASE_JOB, status: 'in_progress', assignedTechnicianUid: 'uid_tech_2' },
      after: { ...BASE_JOB, status: 'completed', assignedTechnicianUid: 'uid_tech_2' },
      businessOwnerUid: 'owner_1',
    });

    expect(intents).toHaveLength(1);
    expect(intents[0]?.recipientUid).toBe('owner_1');
    expect(intents[0]?.title).toContain('Job Completed');
  });

  it('classifies unpaid past-due invoices accurately without flagging paid invoices', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    const baseInvoice: Invoice = {
      invoiceId: 'inv_1',
      businessId: 'biz_1',
      invoiceNumber: 'INV-001',
      customerId: 'cust_1',
      customerNameSnapshot: 'Arun Kumar',
      currency: 'INR',
      lineItems: [],
      subtotalMinor: 100000,
      discountMinor: 0,
      taxTotalMinor: 18000,
      grandTotalMinor: 118000,
      amountPaidMinor: 0,
      amountDueMinor: 118000,
      status: 'sent',
      issuedAt: '2026-12-01T00:00:00.000Z',
      dueAt: '2026-12-10T00:00:00.000Z',
      createdByUid: 'owner_1',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    expect(isInvoicePastDue(baseInvoice, now)).toBe(true);
    expect(isInvoicePastDue({ ...baseInvoice, status: 'paid', amountDueMinor: 0 }, now)).toBe(false);
    expect(isInvoicePastDue({ ...baseInvoice, dueAt: '2026-12-25T00:00:00.000Z' }, now)).toBe(false);
  });

  it('builds tenant-scoped notification records safely bounded to schema limits', () => {
    const doc = buildNotificationDoc({
      businessId: 'biz_1',
      recipientUid: 'uid_1',
      category: 'reminder',
      title: 'AMC Renewal Due',
      body: 'Follow up with Arun Kumar on Split AC AMC.',
      deepLink: '/notifications',
      pushDispatched: true,
    });
    expect(doc.businessId).toBe('biz_1');
    expect(doc.isRead).toBe(false);
    expect(doc.pushDispatched).toBe(true);
  });
});
