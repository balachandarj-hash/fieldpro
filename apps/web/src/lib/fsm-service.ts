'use client';

import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  getDefaultChecklistForCategory,
  getTradeProfile,
  type AppNotification,
  type Business,
  type BusinessCategory,
  type BusinessRole,
  type Customer,
  type CustomerPayment,
  type CustomerPaymentMethod,
  type EquipmentProfile,
  type Invoice,
  type JobChecklistItem,
  type JobPriority,
  type JobStatus,
  type Membership,
  type MembershipStatus,
  type Quotation,
  type QuotationStatus,
  type Reminder,
  type ReminderChannel,
  type ReminderStatus,
  type ReminderType,
  type ServiceJob,
  type Technician,
  type TechnicianAvailability,
} from '@fieldpro/shared-models';
import {
  calculateDocumentTotals,
  canTransitionJobStatus,
  canTransitionQuotationStatus,
  computeInvoiceStatusFromPayment,
  evaluateQuota,
} from '@fieldpro/business-rules';
import {
  customerInputSchema,
  invoiceInputSchema,
  quotationInputSchema,
  recordPaymentInputSchema,
  serviceJobInputSchema,
} from '@fieldpro/validation';
import { OperationType, getFirebaseDb, handleFirestoreError } from './firebase';

function makeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function makeDocNumber(prefix: string): string {
  const stamp = Date.now().toString().slice(-5);
  const rand = Math.floor(10 + Math.random() * 89);
  return `${prefix}-${stamp}${rand}`;
}

// ---- Real-Time Tenant-Scoped Subscriptions ----

export function subscribeCustomers(
  businessId: string,
  onData: (items: Customer[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'customers'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Customer)
        .filter((c) => !c.isArchived)
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (err) => {
      onError?.(err);
    },
  );
}

export function subscribeTechnicians(
  businessId: string,
  role: Membership['role'] | undefined,
  uid: string,
  onData: (items: Technician[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q =
    role === 'technician'
      ? query(
          collection(db, 'technicians'),
          where('businessId', '==', businessId),
          where('uid', '==', uid),
        )
      : query(collection(db, 'technicians'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Technician)
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export function subscribeJobs(
  businessId: string,
  role: Membership['role'] | undefined,
  uid: string,
  onData: (items: ServiceJob[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q =
    role === 'technician'
      ? query(
          collection(db, 'jobs'),
          where('businessId', '==', businessId),
          where('assignedTechnicianUid', '==', uid),
        )
      : query(collection(db, 'jobs'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ServiceJob)
        .sort((a, b) => b.scheduledStartAt.localeCompare(a.scheduledStartAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export function subscribeQuotations(
  businessId: string,
  onData: (items: Quotation[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'quotations'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Quotation)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export function subscribeInvoices(
  businessId: string,
  onData: (items: Invoice[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'invoices'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Invoice)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export function subscribePayments(
  businessId: string,
  onData: (items: CustomerPayment[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'payments'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as CustomerPayment)
        .sort((a, b) => b.paidAt.localeCompare(a.paidAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

// ---- Customers CRUD ----

export async function createCustomer(params: {
  business: Business;
  currentCustomerCount: number;
  uid: string;
  name: string;
  phone: string;
  email?: string;
  customerType: 'residential' | 'commercial';
  line1: string;
  city: string;
  state: string;
  postalCode: string;
  notes?: string;
  equipment?: EquipmentProfile[];
}): Promise<Customer> {
  const quota = evaluateQuota('customers', params.business.entitlements, {
    ...params.business.usage,
    totalCustomers: params.currentCustomerCount,
  });
  if (!quota.allowed) {
    throw new Error(quota.reason ?? 'Customer plan limit reached.');
  }

  const parsed = customerInputSchema.parse({
    name: params.name,
    phone: params.phone,
    email: params.email?.trim() || null,
    customerType: params.customerType,
    address: {
      line1: params.line1,
      city: params.city,
      state: params.state,
      postalCode: params.postalCode,
      country: params.business.country,
    },
    notes: params.notes?.trim() || null,
  });

  const nowIso = new Date().toISOString();
  const customerId = makeId('cust');
  const customer: Customer = {
    customerId,
    businessId: params.business.businessId,
    name: parsed.name,
    phone: parsed.phone,
    alternatePhone: null,
    email: parsed.email || null,
    address: parsed.address,
    customerType: parsed.customerType,
    equipmentProfiles: (params.equipment ?? []).slice(0, 5),
    notes: parsed.notes ?? null,
    totalJobsCount: 0,
    lastServiceAt: null,
    isArchived: false,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'customers', customerId), customer);
    return customer;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `customers/${customerId}`);
  }
}

export async function archiveCustomer(customerId: string): Promise<void> {
  try {
    await updateDoc(doc(getFirebaseDb(), 'customers', customerId), {
      isArchived: true,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customers/${customerId}`);
  }
}

// ---- Technicians CRUD ----

export async function updateTechnicianAvailability(
  technicianId: string,
  availabilityStatus: TechnicianAvailability,
): Promise<void> {
  try {
    await updateDoc(doc(getFirebaseDb(), 'technicians', technicianId), {
      availabilityStatus,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `technicians/${technicianId}`);
  }
}

export async function addTechnicianProfile(params: {
  business: Business;
  name: string;
  phone: string;
  email: string;
  skills: string[];
}): Promise<Technician> {
  const quota = evaluateQuota('technicians', params.business.entitlements, params.business.usage);
  if (!quota.allowed) {
    throw new Error(quota.reason ?? 'Technician seat limit reached. Upgrade to Pro to add more technicians.');
  }

  const nowIso = new Date().toISOString();
  const technicianId = makeId('tech');
  const uniqueSkills = Array.from(new Set(params.skills.map((s) => s.trim()).filter(Boolean))).slice(
    0,
    8,
  );
  const tech: Technician = {
    technicianId,
    businessId: params.business.businessId,
    uid: null,
    name: params.name.trim(),
    phone: params.phone.trim(),
    email: params.email.trim().toLowerCase(),
    skills: uniqueSkills,
    availabilityStatus: 'available',
    activeJobsCount: 0,
    completedJobsCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'technicians', technicianId), tech);
    return tech;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `technicians/${technicianId}`);
  }
}

// ---- Service Jobs CRUD ----

export async function createServiceJob(params: {
  business: Business;
  currentMonthlyJobs: number;
  uid: string;
  customer: Customer;
  technician?: Technician | null;
  title: string;
  serviceCategory: string;
  description: string;
  priority: JobPriority;
  scheduledStartAt: string;
}): Promise<ServiceJob> {
  const quota = evaluateQuota('monthly_jobs', params.business.entitlements, {
    ...params.business.usage,
    monthlyJobs: params.currentMonthlyJobs,
  });
  if (!quota.allowed) {
    throw new Error(quota.reason ?? 'Monthly job limit reached.');
  }

  const parsed = serviceJobInputSchema.parse({
    customerId: params.customer.customerId,
    title: params.title,
    serviceCategory: params.serviceCategory,
    description: params.description,
    priority: params.priority,
    assignedTechnicianId: params.technician?.technicianId ?? null,
    scheduledStartAt: params.scheduledStartAt,
  });

  const nowIso = new Date().toISOString();
  const jobId = makeId('job');
  const addressSnapshot = `${params.customer.address.line1}, ${params.customer.address.city}, ${params.customer.address.state} ${params.customer.address.postalCode}`;

  const job: ServiceJob = {
    jobId,
    businessId: params.business.businessId,
    jobNumber: makeDocNumber('JOB'),
    customerId: params.customer.customerId,
    customerNameSnapshot: params.customer.name,
    customerPhoneSnapshot: params.customer.phone,
    serviceAddressSnapshot: addressSnapshot.slice(0, 300),
    title: parsed.title,
    serviceCategory: parsed.serviceCategory,
    description: parsed.description,
    priority: parsed.priority,
    status: 'scheduled',
    assignedTechnicianId: params.technician?.technicianId ?? null,
    assignedTechnicianUid: params.technician?.uid ?? null,
    assignedTechnicianName: params.technician?.name ?? null,
    scheduledStartAt: parsed.scheduledStartAt,
    scheduledEndAt: null,
    startedAt: null,
    completedAt: null,
    checklist: getDefaultChecklistForCategory(params.business.category),
    beforePhotos: [],
    afterPhotos: [],
    technicianNotes: null,
    quotationId: null,
    invoiceId: null,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'jobs', jobId), job);
    return job;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `jobs/${jobId}`);
  }
}

export async function transitionJobStatus(
  job: ServiceJob,
  nextStatus: JobStatus,
  notes?: string,
): Promise<void> {
  if (!canTransitionJobStatus(job.status, nextStatus)) {
    throw new Error(`Invalid job status transition: ${job.status} → ${nextStatus}`);
  }

  const nowIso = new Date().toISOString();
  const payload: Record<string, unknown> = {
    status: nextStatus,
    updatedAt: nowIso,
  };
  if (nextStatus === 'in_progress' && !job.startedAt) {
    payload.startedAt = nowIso;
  }
  if (nextStatus === 'completed') {
    payload.completedAt = nowIso;
  }
  if (typeof notes === 'string') {
    payload.technicianNotes = notes.slice(0, 2000);
  }

  try {
    await updateDoc(doc(getFirebaseDb(), 'jobs', job.jobId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${job.jobId}`);
  }
}

export async function toggleJobChecklistItem(job: ServiceJob, itemId: string): Promise<void> {
  const updatedChecklist = job.checklist.map((c) =>
    c.id === itemId ? { ...c, completed: !c.completed } : c,
  );
  try {
    await updateDoc(doc(getFirebaseDb(), 'jobs', job.jobId), {
      checklist: updatedChecklist,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `jobs/${job.jobId}`);
  }
}

// ---- Quotations CRUD & 1-Click Conversion to Invoice ----

export async function createQuotation(params: {
  business: Business;
  currentMonthlyQuotations: number;
  uid: string;
  customer: Customer;
  jobId?: string | null;
  lineItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBps: number;
  }>;
  discountMinor?: number;
  validUntilIso: string;
  notes?: string;
}): Promise<Quotation> {
  const quota = evaluateQuota('monthly_quotations', params.business.entitlements, {
    ...params.business.usage,
    monthlyQuotations: params.currentMonthlyQuotations,
  });
  if (!quota.allowed) {
    throw new Error(quota.reason ?? 'Monthly quotation limit reached.');
  }

  const boundedItems = params.lineItems.slice(0, 10);
  const parsed = quotationInputSchema.parse({
    customerId: params.customer.customerId,
    jobId: params.jobId ?? null,
    currency: params.business.currency,
    lineItems: boundedItems,
    discountMinor: params.discountMinor ?? 0,
    validUntil: params.validUntilIso,
    notes: params.notes?.trim() || null,
  });

  const totals = calculateDocumentTotals({
    country: params.business.country,
    lineItems: parsed.lineItems,
    discountMinor: parsed.discountMinor,
  });

  const nowIso = new Date().toISOString();
  const quotationId = makeId('qt');
  const quotation: Quotation = {
    quotationId,
    businessId: params.business.businessId,
    quotationNumber: makeDocNumber(params.business.documentSettings.quotationPrefix || 'QT'),
    customerId: params.customer.customerId,
    customerNameSnapshot: params.customer.name,
    jobId: parsed.jobId ?? null,
    currency: params.business.currency,
    lineItems: totals.lineItems,
    subtotalMinor: totals.subtotalMinor,
    discountMinor: totals.discountMinor,
    taxTotalMinor: totals.taxTotalMinor,
    grandTotalMinor: totals.grandTotalMinor,
    status: 'draft',
    validUntil: parsed.validUntil,
    notes: parsed.notes ?? null,
    pdfStoragePath: null,
    convertedInvoiceId: null,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'quotations', quotationId), quotation);
    return quotation;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `quotations/${quotationId}`);
  }
}

export async function updateQuotationStatus(
  quotation: Quotation,
  nextStatus: QuotationStatus,
): Promise<void> {
  if (!canTransitionQuotationStatus(quotation.status, nextStatus)) {
    throw new Error(`Cannot change quotation from ${quotation.status} to ${nextStatus}`);
  }
  try {
    await updateDoc(doc(getFirebaseDb(), 'quotations', quotation.quotationId), {
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `quotations/${quotation.quotationId}`);
  }
}

export async function convertQuotationToInvoice(params: {
  business: Business;
  uid: string;
  quotation: Quotation;
}): Promise<Invoice> {
  if (params.quotation.status !== 'approved') {
    throw new Error('Approve the quotation before converting it to an invoice.');
  }

  const db = getFirebaseDb();
  const now = new Date();
  const nowIso = now.toISOString();
  const due = new Date(
    now.getTime() + (params.business.documentSettings.paymentTermsDays || 7) * 86_400_000,
  );
  const invoiceId = makeId('inv');

  const invoice: Invoice = {
    invoiceId,
    businessId: params.business.businessId,
    invoiceNumber: makeDocNumber(params.business.documentSettings.invoicePrefix || 'INV'),
    customerId: params.quotation.customerId,
    customerNameSnapshot: params.quotation.customerNameSnapshot,
    jobId: params.quotation.jobId ?? null,
    quotationId: params.quotation.quotationId,
    currency: params.quotation.currency,
    lineItems: params.quotation.lineItems.slice(0, 10),
    subtotalMinor: params.quotation.subtotalMinor,
    discountMinor: params.quotation.discountMinor,
    taxTotalMinor: params.quotation.taxTotalMinor,
    grandTotalMinor: params.quotation.grandTotalMinor,
    amountPaidMinor: 0,
    amountDueMinor: params.quotation.grandTotalMinor,
    status: 'sent',
    issuedAt: nowIso,
    dueAt: due.toISOString(),
    paidAt: null,
    notes: params.quotation.notes ?? null,
    pdfStoragePath: null,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'invoices', invoiceId), invoice);
    batch.update(doc(db, 'quotations', params.quotation.quotationId), {
      status: 'converted',
      convertedInvoiceId: invoiceId,
      updatedAt: nowIso,
    });
    await batch.commit();
    return invoice;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `invoices/${invoiceId}`);
  }
}

// ---- Invoices & Customer Payments ----

export async function createInvoice(params: {
  business: Business;
  currentMonthlyInvoices: number;
  uid: string;
  customer: Customer;
  jobId?: string | null;
  lineItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPriceMinor: number;
    taxRateBps: number;
  }>;
  discountMinor?: number;
  dueAtIso: string;
  notes?: string;
}): Promise<Invoice> {
  const quota = evaluateQuota('monthly_invoices', params.business.entitlements, {
    ...params.business.usage,
    monthlyInvoices: params.currentMonthlyInvoices,
  });
  if (!quota.allowed) {
    throw new Error(quota.reason ?? 'Monthly invoice limit reached.');
  }

  const parsed = invoiceInputSchema.parse({
    customerId: params.customer.customerId,
    jobId: params.jobId ?? null,
    currency: params.business.currency,
    lineItems: params.lineItems.slice(0, 10),
    discountMinor: params.discountMinor ?? 0,
    dueAt: params.dueAtIso,
    notes: params.notes?.trim() || null,
  });

  const totals = calculateDocumentTotals({
    country: params.business.country,
    lineItems: parsed.lineItems,
    discountMinor: parsed.discountMinor,
  });

  const nowIso = new Date().toISOString();
  const invoiceId = makeId('inv');
  const invoice: Invoice = {
    invoiceId,
    businessId: params.business.businessId,
    invoiceNumber: makeDocNumber(params.business.documentSettings.invoicePrefix || 'INV'),
    customerId: params.customer.customerId,
    customerNameSnapshot: params.customer.name,
    jobId: parsed.jobId ?? null,
    quotationId: null,
    currency: params.business.currency,
    lineItems: totals.lineItems,
    subtotalMinor: totals.subtotalMinor,
    discountMinor: totals.discountMinor,
    taxTotalMinor: totals.taxTotalMinor,
    grandTotalMinor: totals.grandTotalMinor,
    amountPaidMinor: 0,
    amountDueMinor: totals.grandTotalMinor,
    status: 'sent',
    issuedAt: nowIso,
    dueAt: parsed.dueAt,
    paidAt: null,
    notes: parsed.notes ?? null,
    pdfStoragePath: null,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'invoices', invoiceId), invoice);
    return invoice;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `invoices/${invoiceId}`);
  }
}

export async function recordInvoicePayment(params: {
  invoice: Invoice;
  uid: string;
  amountMinor: number;
  method: CustomerPaymentMethod;
  referenceNumber?: string;
  notes?: string;
}): Promise<CustomerPayment> {
  const nowIso = new Date().toISOString();
  const parsed = recordPaymentInputSchema.parse({
    invoiceId: params.invoice.invoiceId,
    amountMinor: params.amountMinor,
    method: params.method,
    referenceNumber: params.referenceNumber?.trim() || null,
    notes: params.notes?.trim() || null,
    paidAt: nowIso,
  });

  if (parsed.amountMinor > params.invoice.amountDueMinor) {
    throw new Error('Payment amount cannot exceed the remaining invoice balance due.');
  }

  const paymentId = makeId('pay');
  const newAmountPaid = params.invoice.amountPaidMinor + parsed.amountMinor;
  const newAmountDue = Math.max(0, params.invoice.grandTotalMinor - newAmountPaid);
  const isPastDue = new Date(params.invoice.dueAt).getTime() < Date.now();
  const nextStatus = computeInvoiceStatusFromPayment(
    params.invoice.grandTotalMinor,
    newAmountPaid,
    isPastDue,
  );

  const payment: CustomerPayment = {
    paymentId,
    businessId: params.invoice.businessId,
    invoiceId: params.invoice.invoiceId,
    customerId: params.invoice.customerId,
    currency: params.invoice.currency,
    amountMinor: parsed.amountMinor,
    method: parsed.method,
    referenceNumber: parsed.referenceNumber ?? null,
    notes: parsed.notes ?? null,
    paidAt: parsed.paidAt,
    recordedByUid: params.uid,
    createdAt: nowIso,
  };

  try {
    const db = getFirebaseDb();
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', paymentId), payment);
    batch.update(doc(db, 'invoices', params.invoice.invoiceId), {
      amountPaidMinor: newAmountPaid,
      amountDueMinor: newAmountDue,
      status: nextStatus,
      paidAt: nextStatus === 'paid' ? nowIso : params.invoice.paidAt ?? null,
      updatedAt: nowIso,
    });
    await batch.commit();
    return payment;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `payments/${paymentId}`);
  }
}

// ---- Business Settings Update ----

export async function updateBusinessSettings(params: {
  business: Business;
  name: string;
  category?: BusinessCategory;
  servicesOffered?: string[];
  defaultServiceCategories?: string[];
  email: string;
  phone: string;
  taxId?: string | null;
  defaultTaxRateBps: number;
  quotationPrefix: string;
  invoicePrefix: string;
  paymentTermsDays: number;
  footerNotes?: string | null;
}): Promise<void> {
  const nextCategory = params.category ?? params.business.category;
  const tradeProfile = getTradeProfile(nextCategory);
  const cleanServices = (params.servicesOffered ?? params.business.servicesOffered)
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 8);
  const cleanCategories = (
    params.defaultServiceCategories ??
    (params.category && params.category !== params.business.category
      ? tradeProfile.defaultServiceCategories
      : params.business.defaultServiceCategories)
  )
    .map((s) => s.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 8);

  try {
    await updateDoc(doc(getFirebaseDb(), 'businesses', params.business.businessId), {
      name: params.name.trim(),
      category: nextCategory,
      servicesOffered: cleanServices.length > 0 ? cleanServices : tradeProfile.defaultServices.slice(0, 3),
      defaultServiceCategories:
        cleanCategories.length > 0 ? cleanCategories : tradeProfile.defaultServiceCategories,
      email: params.email.trim(),
      phone: params.phone.trim(),
      taxSettings: {
        taxLabel: params.business.taxSettings.taxLabel,
        taxId: params.taxId?.trim() || null,
        defaultTaxRateBps: Math.max(0, Math.min(5000, Math.round(params.defaultTaxRateBps))),
      },
      documentSettings: {
        ...params.business.documentSettings,
        quotationPrefix: params.quotationPrefix.trim().toUpperCase().slice(0, 8) || 'QT',
        invoicePrefix: params.invoicePrefix.trim().toUpperCase().slice(0, 8) || 'INV',
        paymentTermsDays: Math.max(0, Math.min(365, Math.round(params.paymentTermsDays))),
        footerNotes: params.footerNotes?.trim().slice(0, 500) || null,
      },
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `businesses/${params.business.businessId}`);
  }
}

// ---- Reminders & In-App Notifications ----

export function subscribeReminders(
  businessId: string,
  role: Membership['role'] | undefined,
  uid: string,
  onData: (items: Reminder[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q =
    role === 'technician'
      ? query(
          collection(db, 'reminders'),
          where('businessId', '==', businessId),
          where('assignedUid', '==', uid),
        )
      : query(collection(db, 'reminders'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Reminder)
        .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export async function createReminder(params: {
  businessId: string;
  uid: string;
  assignedUid: string;
  type: ReminderType;
  customerId?: string | null;
  jobId?: string | null;
  invoiceId?: string | null;
  title: string;
  message: string;
  dueAtIso: string;
  channels: ReminderChannel[];
}): Promise<Reminder> {
  const nowIso = new Date().toISOString();
  const reminderId = makeId('rem');
  const uniqueChannels = Array.from(new Set(params.channels)).slice(0, 3);
  const reminder: Reminder = {
    reminderId,
    businessId: params.businessId,
    type: params.type,
    customerId: params.customerId ?? null,
    jobId: params.jobId ?? null,
    invoiceId: params.invoiceId ?? null,
    assignedUid: params.assignedUid,
    title: params.title.trim().slice(0, 140),
    message: params.message.trim().slice(0, 500),
    dueAt: params.dueAtIso,
    channels: uniqueChannels.length > 0 ? uniqueChannels : ['in_app'],
    status: 'pending',
    sentAt: null,
    createdByUid: params.uid,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    await setDoc(doc(getFirebaseDb(), 'reminders', reminderId), reminder);
    return reminder;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `reminders/${reminderId}`);
  }
}

export async function updateReminderStatus(
  reminderId: string,
  status: ReminderStatus,
): Promise<void> {
  try {
    await updateDoc(doc(getFirebaseDb(), 'reminders', reminderId), {
      status,
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `reminders/${reminderId}`);
  }
}

export function subscribeNotifications(
  businessId: string,
  uid: string,
  onData: (items: AppNotification[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'notifications'),
    where('businessId', '==', businessId),
    where('recipientUid', '==', uid),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as AppNotification)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(getFirebaseDb(), 'notifications', notificationId), {
      isRead: true,
      readAt: new Date().toISOString(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

// ---- Company Staff & Roles (Admin, Normal User, Field Technician) ----

export function subscribeBusinessMemberships(
  businessId: string,
  onData: (items: Membership[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'memberships'), where('businessId', '==', businessId));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Membership)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export async function addBusinessStaffMember(params: {
  business: Business;
  actorUid: string;
  activeMemberCount: number;
  displayName: string;
  email: string;
  role: Exclude<BusinessRole, 'business_owner'>;
  phone?: string;
  skills?: string[];
}): Promise<Membership> {
  const isPro =
    params.business.entitlements.planId === 'pro' &&
    ['active', 'trialing', 'grace_period'].includes(params.business.entitlements.status) &&
    params.business.entitlements.maxTechnicians > 1;
  if (!isPro && params.activeMemberCount >= 1) {
    throw new Error(
      'Free plan allows only 1 user (Owner). Upgrade to FieldPro Pro to add unlimited Company Admins, Normal Users, and Field Technicians.',
    );
  }

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim().slice(0, 120);
  if (!cleanName || !cleanEmail.includes('@')) {
    throw new Error('Enter a valid name and email address for the staff member.');
  }

  const nowIso = new Date().toISOString();
  const inviteUid = makeId('usr');
  const membershipId = `${params.business.businessId}_${inviteUid}`;
  const technicianId = params.role === 'technician' ? makeId('tech') : null;

  const membership: Membership = {
    membershipId,
    businessId: params.business.businessId,
    uid: inviteUid,
    email: cleanEmail,
    displayName: cleanName,
    role: params.role,
    status: 'invited',
    technicianId,
    invitedByUid: params.actorUid,
    joinedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  try {
    const db = getFirebaseDb();
    const batch = writeBatch(db);
    batch.set(doc(db, 'memberships', membershipId), membership);
    if (params.role === 'technician' && technicianId) {
      const cleanSkills = (params.skills ?? [])
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8);
      const tech: Technician = {
        technicianId,
        businessId: params.business.businessId,
        uid: null,
        name: cleanName,
        phone: (params.phone?.trim() || params.business.phone).slice(0, 24),
        email: cleanEmail,
        skills: cleanSkills.length > 0 ? cleanSkills : params.business.servicesOffered.slice(0, 3),
        availabilityStatus: 'available',
        activeJobsCount: 0,
        completedJobsCount: 0,
        isActive: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      batch.set(doc(db, 'technicians', technicianId), tech);
    }
    await batch.commit();
    return membership;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `memberships/${membershipId}`);
  }
}

export async function updateBusinessStaffMember(params: {
  membershipId: string;
  role?: Exclude<BusinessRole, 'business_owner'>;
  status?: MembershipStatus;
}): Promise<void> {
  const payload: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
  };
  if (params.role) payload.role = params.role;
  if (params.status) payload.status = params.status;
  try {
    await updateDoc(doc(getFirebaseDb(), 'memberships', params.membershipId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memberships/${params.membershipId}`);
  }
}
