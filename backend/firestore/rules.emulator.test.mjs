/**
 * FieldPro — Real Google Cloud Firestore Rules Engine Integration Suite
 *
 * Executes every production client flow (positive) and attacker walkthrough (negative)
 * against the official Google Cloud Firestore Emulator JAR (`cloud-firestore-emulator.jar`).
 *
 * Usage:
 *   EMU_PORT=8088 node backend/firestore/rules.emulator.test.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../..');
const HOST = process.env.EMU_HOST || '127.0.0.1';
const PORT = Number(process.env.EMU_PORT || 8088);
const PROJECT_ID = 'omega-hydra-m3x0l';
const DB_ID = '(default)'; // Emulator REST :securityRules applies directly to (default); $(database) binds identically on fieldpro-db
const BASE_DOC_PATH = `projects/${PROJECT_ID}/databases/${DB_ID}/documents`;
const BASE_URL = `http://${HOST}:${PORT}/v1/${BASE_DOC_PATH}`;

const rulesSource = fs.readFileSync(path.join(REPO_ROOT, 'firestore.rules'), 'utf8');

// Load firestore.rules into the emulator
const loadRes = await fetch(
  `http://${HOST}:${PORT}/emulator/v1/projects/${PROJECT_ID}:securityRules`,
  {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: rulesSource }] } }),
  },
);
if (!loadRes.ok) {
  console.error('FAILED to compile/load firestore.rules:', loadRes.status, await loadRes.text());
  process.exit(1);
}
console.log('✓ Compiled & loaded firestore.rules into Google Firestore Rules Engine\n');

function makeJwt(claims) {
  const hdr = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const pay = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      iat: Math.floor(Date.now() / 1000) - 60,
      exp: Math.floor(Date.now() / 1000) + 3600,
      ...claims,
    }),
  ).toString('base64url');
  return `${hdr}.${pay}.`;
}

function toFsValue(v) {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === 'boolean') return { booleanValue: v };
  if (typeof v === 'number') return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (typeof v === 'string') return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(toFsValue) } };
  if (typeof v === 'object') {
    const fields = {};
    for (const [k, val] of Object.entries(v)) {
      if (val !== undefined) fields[k] = toFsValue(val);
    }
    return { mapValue: { fields } };
  }
  throw new Error(`Unsupported value: ${v}`);
}

function toFsFields(obj) {
  const fields = {};
  for (const [k, val] of Object.entries(obj)) {
    if (val !== undefined) fields[k] = toFsValue(val);
  }
  return fields;
}

const ADMIN_BYPASS = 'owner'; // Firestore emulator special admin bypass token for seeding server-only docs

async function apiGet(docPath, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${BASE_URL}/${docPath}`, { headers });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

async function apiCreate(colPath, docId, data, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}/${colPath}?documentId=${docId}`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ fields: toFsFields(data) }),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

async function apiPatch(docPath, data, fieldPaths, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const qs = fieldPaths.map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`).join('&');
  const res = await fetch(`${BASE_URL}/${docPath}?${qs}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ fields: toFsFields(data) }),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

async function apiDelete(docPath, token) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${BASE_URL}/${docPath}`, { method: 'DELETE', headers });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

async function apiCommit(writes, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}:commit`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ writes }),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

async function apiQuery(collectionId, filters, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const where =
    filters.length === 0
      ? undefined
      : filters.length === 1
        ? {
            fieldFilter: {
              field: { fieldPath: filters[0][0] },
              op: 'EQUAL',
              value: toFsValue(filters[0][1]),
            },
          }
        : {
            compositeFilter: {
              op: 'AND',
              filters: filters.map(([field, val]) => ({
                fieldFilter: {
                  field: { fieldPath: field },
                  op: 'EQUAL',
                  value: toFsValue(val),
                },
              })),
            },
          };
  const structuredQuery = {
    from: [{ collectionId }],
    ...(where ? { where } : {}),
    limit: 50,
  };
  const res = await fetch(`${BASE_URL}:runQuery`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ structuredQuery }),
  });
  return { ok: res.ok, status: res.status, text: await res.text() };
}

const results = [];
function assertPass(name, res) {
  if (res.ok) {
    results.push({ name, pass: true });
    console.log(`  PASS  ${name}`);
  } else {
    results.push({ name, pass: false, detail: `Expected 2xx, got ${res.status}: ${res.text}` });
    console.error(`  FAIL  ${name}\n        -> ${res.status}: ${res.text}`);
  }
}

function assertDenied(name, res) {
  if (res.status === 403) {
    results.push({ name, pass: true });
    console.log(`  PASS  ${name} (403 denied)`);
  } else {
    results.push({ name, pass: false, detail: `Expected 403, got ${res.status}: ${res.text}` });
    console.error(`  FAIL  ${name}\n        -> Expected 403, got ${res.status}: ${res.text}`);
  }
}

// Identities
const nowIso = new Date().toISOString();
const ownerUid = 'MqdYgwl658MBWKSopEEbqMqcoxF3';
const ownerEmail = 'balachandar.j@gmail.com';
const ownerTok = makeJwt({ user_id: ownerUid, sub: ownerUid, email: ownerEmail, email_verified: true });

const techUid = 'tech_user_uid_001';
const techEmail = 'tech1@zeroeb.com';
const techTok = makeJwt({ user_id: techUid, sub: techUid, email: techEmail, email_verified: true });

const otherUid = 'tenant_b_owner_uid';
const otherEmail = 'owner@tenantb.com';
const otherTok = makeJwt({ user_id: otherUid, sub: otherUid, email: otherEmail, email_verified: true });

const unverifiedTok = makeJwt({ user_id: 'unv_uid', sub: 'unv_uid', email: 'unv@example.com', email_verified: false });

const adminUid = 'super_admin_uid_001';
const adminEmail = 'ecopower2026@gmail.com';
const adminTok = makeJwt({ user_id: adminUid, sub: adminUid, email: adminEmail, email_verified: true });

const bizA = 'biz_30aabbccddee';
const techOwnerId = 'tech_owner_001';
const techFieldId = 'tech_field_002';
const bizB = 'biz_tenantb_999';
const techBId = 'tech_tenantb_001';

console.log('=== POSITIVE END-TO-END FLOWS ===');

// 1. Google Sign-In: create & update users/{uid}
const ownerUserDoc = {
  uid: ownerUid,
  email: ownerEmail,
  emailVerified: true,
  displayName: 'Balachandar J',
  phone: null,
  photoUrl: 'https://lh3.googleusercontent.com/a/photo',
  preferredLocale: 'en-IN',
  defaultBusinessId: null,
  platformRole: 'user',
  fcmTokens: ['fcm_tok_1', 'fcm_tok_2'],
  marketingConsent: { emailOptIn: true, updatedAt: nowIso },
  onboardingCompleted: false,
  createdAt: nowIso,
  updatedAt: nowIso,
};
assertPass('1a. Create users/{uid} on Google Sign-In', await apiCreate('users', ownerUid, ownerUserDoc, ownerTok));

// 2. Onboarding 3-doc atomic batch with MAX 8 servicesOffered
const bizADoc = {
  businessId: bizA,
  name: 'Zeroeb.com',
  category: 'hvac',
  country: 'IN',
  currency: 'INR',
  timezone: 'Asia/Kolkata',
  email: ownerEmail,
  phone: '+919840012345',
  address: {
    line1: '12 Anna Salai',
    line2: 'Floor 2',
    city: 'Chennai',
    state: 'Tamil Nadu',
    postalCode: '600002',
    country: 'IN',
  },
  servicesOffered: [
    'AC Repair', 'Split AC Install', 'Gas Refill', 'AMC Maintenance',
    'Chiller Service', 'Duct Cleaning', 'Thermostat Repair', 'VRV Diagnostics',
  ],
  defaultServiceCategories: ['Repair', 'Installation', 'Preventive Maintenance', 'Gas Refill', 'AMC Service'],
  taxSettings: { taxLabel: 'GST', taxId: null, defaultTaxRateBps: 1800 },
  documentSettings: {
    quotationPrefix: 'QT',
    nextQuotationSeq: 1,
    invoicePrefix: 'INV',
    nextInvoiceSeq: 1,
    paymentTermsDays: 7,
    footerNotes: null,
    logoStoragePath: null,
  },
  ownerUid,
  entitlements: {
    planId: 'free',
    status: 'active',
    maxCustomers: 25,
    maxMonthlyJobs: 30,
    maxMonthlyQuotations: 10,
    maxMonthlyInvoices: 10,
    maxTechnicians: 1,
    customBranding: false,
    advancedReminders: false,
    detailedReports: false,
    extendedBackup: false,
  },
  usage: {
    periodKey: '2026-12',
    totalCustomers: 0,
    monthlyJobs: 0,
    monthlyQuotations: 0,
    monthlyInvoices: 0,
    activeTechnicians: 1,
  },
  referralCode: 'FP-ZEROEB1234',
  referredByCode: null,
  acquisitionSource: 'direct',
  status: 'active',
  createdAt: nowIso,
  updatedAt: nowIso,
};

const memADoc = {
  membershipId: `${bizA}_${ownerUid}`,
  businessId: bizA,
  uid: ownerUid,
  email: ownerEmail,
  displayName: 'Balachandar J',
  role: 'business_owner',
  status: 'active',
  technicianId: techOwnerId,
  invitedByUid: null,
  joinedAt: nowIso,
  createdAt: nowIso,
  updatedAt: nowIso,
};

const techOwnerDoc = {
  technicianId: techOwnerId,
  businessId: bizA,
  uid: ownerUid,
  name: 'Balachandar J',
  phone: '+919840012345',
  email: ownerEmail,
  skills: bizADoc.servicesOffered,
  availabilityStatus: 'available',
  activeJobsCount: 0,
  completedJobsCount: 0,
  isActive: true,
  createdAt: nowIso,
  updatedAt: nowIso,
};

assertPass(
  '2. Atomic 3-doc onboarding batch (businesses + memberships + technicians, 8 services)',
  await apiCommit(
    [
      { update: { name: `${BASE_DOC_PATH}/businesses/${bizA}`, fields: toFsFields(bizADoc) } },
      { update: { name: `${BASE_DOC_PATH}/memberships/${bizA}_${ownerUid}`, fields: toFsFields(memADoc) } },
      { update: { name: `${BASE_DOC_PATH}/technicians/${techOwnerId}`, fields: toFsFields(techOwnerDoc) } },
    ],
    ownerTok,
  ),
);

// 3. Update users/{uid} after onboarding
assertPass(
  '3. Update users/{uid} with defaultBusinessId & onboardingCompleted',
  await apiPatch(
    `users/${ownerUid}`,
    {
      displayName: 'Balachandar J',
      phone: '+919840012345',
      emailVerified: true,
      preferredLocale: 'en-IN',
      defaultBusinessId: bizA,
      onboardingCompleted: true,
      updatedAt: nowIso,
    },
    ['displayName', 'phone', 'emailVerified', 'preferredLocale', 'defaultBusinessId', 'onboardingCompleted', 'updatedAt'],
    ownerTok,
  ),
);

// 4. Update business settings
assertPass(
  '4. Update businesses/{businessId} settings (name, tax, doc prefixes)',
  await apiPatch(
    `businesses/${bizA}`,
    {
      name: 'Zeroeb HVAC Services',
      email: ownerEmail,
      phone: '+919840012345',
      taxSettings: { taxLabel: 'GST', taxId: '33AAACG1234F1Z5', defaultTaxRateBps: 1800 },
      documentSettings: {
        ...bizADoc.documentSettings,
        footerNotes: 'Thank you for choosing Zeroeb!',
      },
      updatedAt: nowIso,
    },
    ['name', 'email', 'phone', 'taxSettings', 'documentSettings', 'updatedAt'],
    ownerTok,
  ),
);

// Seed a field technician membership + profile via server admin bypass (simulating invite Cloud Function)
await apiCreate(
  'memberships',
  `${bizA}_${techUid}`,
  {
    membershipId: `${bizA}_${techUid}`,
    businessId: bizA,
    uid: techUid,
    email: techEmail,
    displayName: 'Karthik Tech',
    role: 'technician',
    status: 'active',
    technicianId: techFieldId,
    invitedByUid: ownerUid,
    joinedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  ADMIN_BYPASS,
);
await apiCreate(
  'technicians',
  techFieldId,
  {
    technicianId: techFieldId,
    businessId: bizA,
    uid: techUid,
    name: 'Karthik Tech',
    phone: '+919840055555',
    email: techEmail,
    skills: ['AC Repair', 'Gas Refill'],
    availabilityStatus: 'available',
    activeJobsCount: 0,
    completedJobsCount: 0,
    isActive: true,
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  ADMIN_BYPASS,
);

// Also onboard Tenant B for cross-tenant attack tests
assertPass(
  '4b. Onboard Tenant B cleanly',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/businesses/${bizB}`,
          fields: toFsFields({
            ...bizADoc,
            businessId: bizB,
            name: 'FlowRight Plumbing LLC',
            category: 'plumbing',
            country: 'US',
            currency: 'USD',
            timezone: 'America/New_York',
            email: otherEmail,
            address: { line1: '100 Main St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'US' },
            servicesOffered: ['Leak Detection & Repair', 'Drain Cleaning', 'Water Heater Service'],
            defaultServiceCategories: ['Leak Repair', 'Installation', 'Drain Cleaning', 'Preventive Maintenance', 'AMC Service'],
            taxSettings: { taxLabel: 'Sales Tax', taxId: null, defaultTaxRateBps: 825 },
            ownerUid: otherUid,
            referralCode: 'FP-FLOWR999',
          }),
        },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/memberships/${bizB}_${otherUid}`,
          fields: toFsFields({
            ...memADoc,
            membershipId: `${bizB}_${otherUid}`,
            businessId: bizB,
            uid: otherUid,
            email: otherEmail,
            displayName: 'Tenant B Owner',
            technicianId: techBId,
          }),
        },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/technicians/${techBId}`,
          fields: toFsFields({
            ...techOwnerDoc,
            technicianId: techBId,
            businessId: bizB,
            uid: otherUid,
            name: 'Tenant B Owner',
            email: otherEmail,
          }),
        },
      },
    ],
    otherTok,
  ),
);

// 5. Create & update Customer with MAX 5 equipmentProfiles
const custId = 'cust_001';
const equip5 = Array.from({ length: 5 }, (_, i) => ({
  id: `eq_${i + 1}`,
  type: 'Split AC',
  brand: 'Daikin',
  model: `FTKM-${i + 1}`,
  serialNumber: `SN00${i + 1}`,
  capacity: '1.5 Ton',
  installedDate: '2025-04-01',
}));
assertPass(
  '5a. Create customer with MAX 5 equipment profiles',
  await apiCreate(
    'customers',
    custId,
    {
      customerId: custId,
      businessId: bizA,
      name: 'Ramesh Kumar',
      phone: '+919840099999',
      alternatePhone: null,
      email: 'ramesh@example.com',
      address: { line1: '5 T Nagar', city: 'Chennai', state: 'TN', postalCode: '600017', country: 'IN' },
      customerType: 'residential',
      equipmentProfiles: equip5,
      notes: 'Preferred morning slots',
      totalJobsCount: 0,
      lastServiceAt: null,
      isArchived: false,
      createdByUid: ownerUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);
assertPass(
  '5b. Update customer notes',
  await apiPatch(`customers/${custId}`, { notes: 'Updated notes', updatedAt: nowIso }, ['notes', 'updatedAt'], ownerTok),
);

// 6. Create Job with MAX 8 checklist + 5 beforePhotos + 5 afterPhotos
const jobId = 'job_001';
const checklist8 = Array.from({ length: 8 }, (_, i) => ({
  id: `chk_${i + 1}`,
  label: `Inspection item ${i + 1}`,
  completed: false,
}));
const photos5 = Array.from({ length: 5 }, (_, i) => ({
  storagePath: `businesses/${bizA}/jobs/${jobId}/before/img_${i + 1}.jpg`,
  caption: `Photo ${i + 1}`,
  uploadedAt: nowIso,
  uploadedByUid: ownerUid,
}));
assertPass(
  '6a. Create job with MAX 8 checklist + 5 beforePhotos + 5 afterPhotos (assigned to field tech)',
  await apiCreate(
    'jobs',
    jobId,
    {
      jobId,
      businessId: bizA,
      jobNumber: 'JOB-1001',
      customerId: custId,
      customerNameSnapshot: 'Ramesh Kumar',
      customerPhoneSnapshot: '+919840099999',
      serviceAddressSnapshot: '5 T Nagar, Chennai, TN 600017',
      title: 'Split AC Gas Refill & Coil Wash',
      serviceCategory: 'Gas Refill',
      description: 'Low cooling reported by customer',
      priority: 'high',
      status: 'scheduled',
      assignedTechnicianId: techFieldId,
      assignedTechnicianUid: techUid,
      assignedTechnicianName: 'Karthik Tech',
      scheduledStartAt: nowIso,
      scheduledEndAt: null,
      startedAt: null,
      completedAt: null,
      checklist: checklist8,
      beforePhotos: photos5,
      afterPhotos: photos5,
      technicianNotes: null,
      quotationId: null,
      invoiceId: null,
      createdByUid: ownerUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 7. Technician workflow: read assigned job, transition scheduled -> in_progress -> completed
assertPass('7a. Technician reads assigned job', await apiGet(`jobs/${jobId}`, techTok));
assertPass(
  '7b. Technician starts job (scheduled -> in_progress)',
  await apiPatch(
    `jobs/${jobId}`,
    { status: 'in_progress', startedAt: nowIso, updatedAt: nowIso },
    ['status', 'startedAt', 'updatedAt'],
    techTok,
  ),
);
assertPass(
  '7c. Technician completes job (in_progress -> completed)',
  await apiPatch(
    `jobs/${jobId}`,
    { status: 'completed', completedAt: nowIso, technicianNotes: 'Filled R32 gas', updatedAt: nowIso },
    ['status', 'completedAt', 'technicianNotes', 'updatedAt'],
    techTok,
  ),
);

// 8. Create Quotation with MAX 10 line items
const quoteId = 'qt_001';
const lineItems10 = Array.from({ length: 10 }, (_, i) => ({
  id: `li_${i + 1}`,
  description: `HVAC Part / Labor #${i + 1}`,
  quantity: 1,
  unitPriceMinor: 50000,
  taxRateBps: 1800,
  lineTotalMinor: 59000,
}));
assertPass(
  '8. Create quotation with MAX 10 line items',
  await apiCreate(
    'quotations',
    quoteId,
    {
      quotationId: quoteId,
      businessId: bizA,
      quotationNumber: 'QT-1001',
      customerId: custId,
      customerNameSnapshot: 'Ramesh Kumar',
      jobId,
      currency: 'INR',
      lineItems: lineItems10,
      subtotalMinor: 500000,
      discountMinor: 0,
      taxTotalMinor: 90000,
      grandTotalMinor: 590000,
      status: 'sent',
      validUntil: nowIso,
      notes: 'Valid 15 days',
      pdfStoragePath: null,
      convertedInvoiceId: null,
      createdByUid: ownerUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 9. Atomic quote -> invoice conversion batch with MAX 10 line items
const invId = 'inv_001';
assertPass(
  '9. Atomic quote -> invoice conversion batch (10 line items)',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/invoices/${invId}`,
          fields: toFsFields({
            invoiceId: invId,
            businessId: bizA,
            invoiceNumber: 'INV-1001',
            customerId: custId,
            customerNameSnapshot: 'Ramesh Kumar',
            jobId,
            quotationId: quoteId,
            currency: 'INR',
            lineItems: lineItems10,
            subtotalMinor: 500000,
            discountMinor: 0,
            taxTotalMinor: 90000,
            grandTotalMinor: 590000,
            amountPaidMinor: 0,
            amountDueMinor: 590000,
            status: 'sent',
            issuedAt: nowIso,
            dueAt: nowIso,
            paidAt: null,
            notes: null,
            pdfStoragePath: null,
            createdByUid: ownerUid,
            createdAt: nowIso,
            updatedAt: nowIso,
          }),
        },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/quotations/${quoteId}`,
          fields: toFsFields({ status: 'converted', convertedInvoiceId: invId, updatedAt: nowIso }),
        },
        updateMask: { fieldPaths: ['status', 'convertedInvoiceId', 'updatedAt'] },
      },
    ],
    ownerTok,
  ),
);

// 10. Atomic recordInvoicePayment batch
const payId = 'pay_001';
assertPass(
  '10. Atomic payment + invoice paid batch',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/payments/${payId}`,
          fields: toFsFields({
            paymentId: payId,
            businessId: bizA,
            invoiceId: invId,
            customerId: custId,
            currency: 'INR',
            amountMinor: 590000,
            method: 'upi',
            referenceNumber: 'UPI998877',
            notes: null,
            paidAt: nowIso,
            recordedByUid: ownerUid,
            createdAt: nowIso,
          }),
        },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/invoices/${invId}`,
          fields: toFsFields({
            amountPaidMinor: 590000,
            amountDueMinor: 0,
            status: 'paid',
            paidAt: nowIso,
            updatedAt: nowIso,
          }),
        },
        updateMask: { fieldPaths: ['amountPaidMinor', 'amountDueMinor', 'status', 'paidAt', 'updatedAt'] },
      },
    ],
    ownerTok,
  ),
);

// 11. Reminders CRUD (owner create, tech update status, owner delete)
const remId = 'rem_001';
assertPass(
  '11a. Create reminder assigned to technician',
  await apiCreate(
    'reminders',
    remId,
    {
      reminderId: remId,
      businessId: bizA,
      type: 'service_followup',
      customerId: custId,
      jobId,
      invoiceId: invId,
      assignedUid: techUid,
      title: '90-day filter check',
      message: 'Call Ramesh for quarterly filter service',
      dueAt: nowIso,
      channels: ['in_app', 'push'],
      status: 'pending',
      sentAt: null,
      createdByUid: ownerUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);
assertPass(
  '11b. Technician marks assigned reminder completed',
  await apiPatch(`reminders/${remId}`, { status: 'completed', updatedAt: nowIso }, ['status', 'updatedAt'], techTok),
);
assertPass('11c. Owner deletes reminder', await apiDelete(`reminders/${remId}`, ownerTok));

// 12. Support conversation + message atomic batch
const convId = 'sup_001';
const msgId = 'msg_001';
assertPass(
  '12a. Atomic support conversation + initial user message',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/support_conversations/${convId}`,
          fields: toFsFields({
            conversationId: convId,
            businessId: bizA,
            userUid: ownerUid,
            ticketNumber: null,
            subject: 'How do I export invoices?',
            category: 'how_to',
            status: 'ai_active',
            priority: 'normal',
            escalatedReason: null,
            assignedAdminUid: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          }),
        },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/support_conversations/${convId}/messages/${msgId}`,
          fields: toFsFields({
            messageId: msgId,
            authorUid: ownerUid,
            sender: 'user',
            content: 'How do I download a PDF invoice?',
            citations: [],
            createdAt: nowIso,
          }),
        },
      },
    ],
    ownerTok,
  ),
);

// 13. Super Admin: platform_config/plans, platform_config/feature_flags, support ticket reply & resolve
const planConfig = {
  free: {
    planId: 'free',
    displayName: 'Free',
    tagline: 'Start your HVAC business',
    trialDays: 0,
    entitlements: {
      planId: 'free',
      maxCustomers: 25,
      maxMonthlyJobs: 30,
      maxMonthlyQuotations: 10,
      maxMonthlyInvoices: 10,
      maxTechnicians: 1,
      customBranding: false,
      advancedReminders: false,
      detailedReports: false,
      extendedBackup: false,
    },
    pricing: {
      IN: { country: 'IN', currency: 'INR', monthlyMinor: 0, annualMinor: 0 },
      US: { country: 'US', currency: 'USD', monthlyMinor: 0, annualMinor: 0 },
    },
  },
  pro: {
    planId: 'pro',
    displayName: 'Pro',
    tagline: 'Scale your field team',
    trialDays: 14,
    entitlements: {
      planId: 'pro',
      maxCustomers: 100000,
      maxMonthlyJobs: 100000,
      maxMonthlyQuotations: 100000,
      maxMonthlyInvoices: 100000,
      maxTechnicians: 25,
      customBranding: true,
      advancedReminders: true,
      detailedReports: true,
      extendedBackup: true,
    },
    pricing: {
      IN: {
        country: 'IN',
        currency: 'INR',
        monthlyMinor: 29900,
        annualMinor: 299000,
        razorpayMonthlyPlanId: 'plan_in_m',
        razorpayAnnualPlanId: 'plan_in_y',
        googlePlayMonthlyProductId: 'fieldpro_pro_monthly_in',
        googlePlayAnnualProductId: 'fieldpro_pro_annual_in',
      },
      US: {
        country: 'US',
        currency: 'USD',
        monthlyMinor: 999,
        annualMinor: 9990,
        stripeMonthlyPriceId: 'price_us_m',
        stripeAnnualPriceId: 'price_us_y',
        googlePlayMonthlyProductId: 'fieldpro_pro_monthly_us',
        googlePlayAnnualProductId: 'fieldpro_pro_annual_us',
      },
    },
  },
  updatedAt: nowIso,
};
assertPass('13a. Super Admin saves platform_config/plans', await apiCreate('platform_config', 'plans', planConfig, adminTok));
assertPass(
  '13b. Super Admin saves platform_config/feature_flags',
  await apiCreate(
    'platform_config',
    'feature_flags',
    {
      aiSupportEnabled: true,
      referralsEnabled: true,
      tamilBetaEnabled: false,
      maintenanceBanner: null,
      updatedAt: nowIso,
    },
    adminTok,
  ),
);
assertPass(
  '13c. Super Admin replies to & resolves support ticket',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/support_conversations/${convId}`,
          fields: toFsFields({ status: 'resolved', assignedAdminUid: adminUid, updatedAt: nowIso }),
        },
        updateMask: { fieldPaths: ['status', 'assignedAdminUid', 'updatedAt'] },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/support_conversations/${convId}/messages/msg_admin_1`,
          fields: toFsFields({
            messageId: 'msg_admin_1',
            authorUid: adminUid,
            sender: 'support_agent',
            content: 'Click Download PDF on any invoice.',
            citations: ['KB-04'],
            createdAt: nowIso,
          }),
        },
      },
    ],
    adminTok,
  ),
);

console.log('\n=== NEGATIVE SECURITY & ATTACK TESTS (ALL MUST BE 403) ===');

// 14. Unauthenticated access denied
assertDenied('14. Unauthenticated read businesses', await apiGet(`businesses/${bizA}`, null));

// 15. Unverified email user creating business denied
assertDenied(
  '15. Unverified email user creating business',
  await apiCreate('businesses', 'biz_unv', { ...bizADoc, businessId: 'biz_unv', ownerUid: 'unv_uid' }, unverifiedTok),
);

// 16. Forging Pro entitlements on business create
assertDenied(
  '16. Forging Pro entitlements on business create',
  await apiCreate(
    'businesses',
    'biz_fakepro',
    {
      ...bizADoc,
      businessId: 'biz_fakepro',
      entitlements: { ...bizADoc.entitlements, planId: 'pro', maxCustomers: 999999, customBranding: true },
    },
    ownerTok,
  ),
);

// 17. Mutating entitlements or currency on business update
assertDenied(
  '17a. Mutating entitlements on business update',
  await apiPatch(
    `businesses/${bizA}`,
    { entitlements: { ...bizADoc.entitlements, planId: 'pro' }, updatedAt: nowIso },
    ['entitlements', 'updatedAt'],
    ownerTok,
  ),
);
assertDenied(
  '17b. Mutating currency on business update',
  await apiPatch(`businesses/${bizA}`, { currency: 'USD', updatedAt: nowIso }, ['currency', 'updatedAt'], ownerTok),
);

// 18. Setting logoStoragePath on Free plan
assertDenied(
  '18. Setting custom logoStoragePath on Free plan',
  await apiPatch(
    `businesses/${bizA}`,
    {
      documentSettings: { ...bizADoc.documentSettings, logoStoragePath: `businesses/${bizA}/logo.png` },
      updatedAt: nowIso,
    },
    ['documentSettings', 'updatedAt'],
    ownerTok,
  ),
);

// 19. Cross-tenant reads denied
assertDenied('19a. Tenant B reading Tenant A business', await apiGet(`businesses/${bizA}`, otherTok));
assertDenied('19b. Tenant B reading Tenant A customer', await apiGet(`customers/${custId}`, otherTok));
assertDenied('19c. Tenant B reading Tenant A invoice', await apiGet(`invoices/${invId}`, otherTok));

// 20. Cross-tenant write into Tenant A denied
assertDenied(
  '20. Tenant B creating customer in Tenant A',
  await apiCreate(
    'customers',
    'cust_hijack',
    {
      customerId: 'cust_hijack',
      businessId: bizA,
      name: 'Attacker',
      phone: '+15551234567',
      address: { line1: '1 Evil St', city: 'LA', state: 'CA', postalCode: '90001', country: 'US' },
      customerType: 'residential',
      equipmentProfiles: [],
      totalJobsCount: 0,
      isArchived: false,
      createdByUid: otherUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    otherTok,
  ),
);

// 21. Cross-tenant FK injection (Tenant B creating job referencing Tenant A customerId)
assertDenied(
  '21. Cross-tenant FK injection (Tenant B job -> Tenant A customer)',
  await apiCreate(
    'jobs',
    'job_fk_attack',
    {
      jobId: 'job_fk_attack',
      businessId: bizB,
      jobNumber: 'JOB-9999',
      customerId: custId, // belongs to bizA!
      customerNameSnapshot: 'Ramesh',
      customerPhoneSnapshot: '+919840099999',
      serviceAddressSnapshot: '5 T Nagar',
      title: 'Attack',
      serviceCategory: 'Repair',
      description: '',
      priority: 'normal',
      status: 'scheduled',
      assignedTechnicianId: null,
      assignedTechnicianUid: null,
      assignedTechnicianName: null,
      scheduledStartAt: nowIso,
      checklist: [],
      beforePhotos: [],
      afterPhotos: [],
      createdByUid: otherUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    otherTok,
  ),
);

// 22. Server-only collections blocked for clients
assertDenied(
  '22a. Client writing subscriptions directly',
  await apiCreate('subscriptions', bizA, { businessId: bizA, planId: 'pro', status: 'active' }, ownerTok),
);
assertDenied(
  '22b. Client writing audit_logs directly',
  await apiCreate('audit_logs', 'log_fake', { businessId: bizA, action: 'fake' }, ownerTok),
);

// 23. Free plan adding 2nd technician denied (activeTechnicians == 1 >= maxTechnicians == 1)
assertDenied(
  '23. Free plan adding 2nd technician blocked by seat quota',
  await apiCreate(
    'technicians',
    'tech_extra_99',
    {
      technicianId: 'tech_extra_99',
      businessId: bizA,
      uid: null,
      name: 'Extra Tech',
      phone: '+919840077777',
      email: 'extra@zeroeb.com',
      skills: ['AC Repair'],
      availabilityStatus: 'available',
      activeJobsCount: 0,
      completedJobsCount: 0,
      isActive: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 24. Technician privilege escalation / forbidden reads & transitions
assertDenied('24a. Technician reading invoice', await apiGet(`invoices/${invId}`, techTok));
assertDenied('24b. Technician reading payment', await apiGet(`payments/${payId}`, techTok));
assertDenied(
  '24c. Technician reopening completed job',
  await apiPatch(`jobs/${jobId}`, { status: 'in_progress', updatedAt: nowIso }, ['status', 'updatedAt'], techTok),
);

// 25. Non-admin writing platform_config or escalating platformRole
assertDenied(
  '25a. Non-admin writing platform_config/feature_flags',
  await apiPatch('platform_config/feature_flags', { tamilBetaEnabled: true, updatedAt: nowIso }, ['tamilBetaEnabled', 'updatedAt'], ownerTok),
);
assertDenied(
  '25b. User escalating platformRole to super_admin',
  await apiPatch(`users/${ownerUid}`, { platformRole: 'super_admin', updatedAt: nowIso }, ['platformRole', 'updatedAt'], ownerTok),
);

// 26. Non-admin forging escalated support ticket
assertDenied(
  '26. Non-admin forging escalated_open support conversation',
  await apiCreate(
    'support_conversations',
    'sup_forge',
    {
      conversationId: 'sup_forge',
      businessId: bizA,
      userUid: ownerUid,
      ticketNumber: 'FP-999',
      subject: 'Forged escalation',
      category: 'billing_dispute',
      status: 'escalated_open',
      priority: 'critical',
      escalatedReason: 'Forged',
      assignedAdminUid: adminUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 27. User posting message to resolved conversation denied
assertDenied(
  '27. User posting to resolved support conversation',
  await apiCreate(
    `support_conversations/${convId}/messages`,
    'msg_after_close',
    {
      messageId: 'msg_after_close',
      authorUid: ownerUid,
      sender: 'user',
      content: 'Reopen please',
      citations: [],
      createdAt: nowIso,
    },
    ownerTok,
  ),
);

// 28. Overpayment / already-paid invoice payment attack denied
assertDenied(
  '28. Payment against already-paid invoice blocked',
  await apiCreate(
    'payments',
    'pay_dup_attack',
    {
      paymentId: 'pay_dup_attack',
      businessId: bizA,
      invoiceId: invId,
      customerId: custId,
      currency: 'INR',
      amountMinor: 1000,
      method: 'cash',
      referenceNumber: null,
      notes: null,
      paidAt: nowIso,
      recordedByUid: ownerUid,
      createdAt: nowIso,
    },
    ownerTok,
  ),
);

// 29. Real Firestore LIST queries (all dashboard/page listeners)
console.log('\n=== LIVE FIRESTORE LIST QUERIES (DASHBOARD & PAGES) ===');
assertPass('29a. Owner lists customers by businessId', await apiQuery('customers', [['businessId', bizA]], ownerTok));
assertPass('29b. Owner lists technicians by businessId', await apiQuery('technicians', [['businessId', bizA]], ownerTok));
assertPass('29c. Owner lists jobs by businessId', await apiQuery('jobs', [['businessId', bizA]], ownerTok));
assertPass('29d. Owner lists quotations by businessId', await apiQuery('quotations', [['businessId', bizA]], ownerTok));
assertPass('29e. Owner lists invoices by businessId', await apiQuery('invoices', [['businessId', bizA]], ownerTok));
assertPass('29f. Owner lists payments by businessId', await apiQuery('payments', [['businessId', bizA]], ownerTok));
assertPass('29g. Owner lists reminders by businessId', await apiQuery('reminders', [['businessId', bizA]], ownerTok));
assertPass('29h. Owner lists notifications by businessId + recipientUid', await apiQuery('notifications', [['businessId', bizA], ['recipientUid', ownerUid]], ownerTok));
assertPass('29i. Owner lists subscription_events by businessId', await apiQuery('subscription_events', [['businessId', bizA]], ownerTok));
assertPass('29j. Owner lists support_conversations by businessId', await apiQuery('support_conversations', [['businessId', bizA]], ownerTok));
assertPass('29k. Technician lists assigned jobs (businessId + assignedTechnicianUid)', await apiQuery('jobs', [['businessId', bizA], ['assignedTechnicianUid', techUid]], techTok));
assertPass('29l. Technician lists own technician profile (businessId + uid)', await apiQuery('technicians', [['businessId', bizA], ['uid', techUid]], techTok));
assertPass('29m. Technician lists assigned reminders (businessId + assignedUid)', await apiQuery('reminders', [['businessId', bizA], ['assignedUid', techUid]], techTok));
assertPass('29n. Super Admin lists all businesses & users', await apiQuery('businesses', [], adminTok));
assertDenied('30a. Tenant B listing Tenant A customers blocked', await apiQuery('customers', [['businessId', bizA]], otherTok));
assertDenied('30b. Technician listing all tenant jobs without assignedTechnicianUid blocked', await apiQuery('jobs', [['businessId', bizA]], techTok));
assertDenied('30c. Owner listing all businesses globally blocked', await apiQuery('businesses', [], ownerTok));

// 31. Company Staff Roles (Admin / Normal User / Technician), Free=1 vs Pro=Unlimited User Limits & Super Admin Company Controls
console.log('\n=== STAFF ROLES, PLAN USER LIMITS & SUPER ADMIN COMPANY CONTROLS ===');
const staffUid = 'staff_user_uid_001';
const staffEmail = 'office@zeroeb.com';
const staffTok = makeJwt({ user_id: staffUid, sub: staffUid, email: staffEmail, email_verified: true });

// 31a. Free plan blocks adding a 2nd user (Normal User / Admin / Tech)
assertDenied(
  '31a. Free plan blocks adding 2nd company user (Normal User staff)',
  await apiCreate(
    'memberships',
    `${bizA}_${staffUid}`,
    {
      membershipId: `${bizA}_${staffUid}`,
      businessId: bizA,
      uid: staffUid,
      email: staffEmail,
      displayName: 'Priya Office Staff',
      role: 'staff',
      status: 'active',
      technicianId: null,
      invitedByUid: ownerUid,
      joinedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 31b. Super Admin suspends Tenant B, then reactivates Tenant B
assertPass(
  '31b. Super Admin suspends Tenant B company',
  await apiPatch(`businesses/${bizB}`, { status: 'suspended', updatedAt: nowIso }, ['status', 'updatedAt'], adminTok),
);
assertDenied(
  '31c. Suspended Tenant B cannot create customers',
  await apiCreate(
    'customers',
    'cust_susp_b',
    {
      customerId: 'cust_susp_b',
      businessId: bizB,
      name: 'Blocked Customer',
      phone: '+15125550101',
      address: { line1: '2 Main St', city: 'Austin', state: 'TX', postalCode: '78701', country: 'US' },
      customerType: 'residential',
      equipmentProfiles: [],
      totalJobsCount: 0,
      isArchived: false,
      createdByUid: otherUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    otherTok,
  ),
);
assertPass(
  '31d. Super Admin reactivates Tenant B company',
  await apiPatch(`businesses/${bizB}`, { status: 'active', updatedAt: nowIso }, ['status', 'updatedAt'], adminTok),
);

// 31e. Super Admin upgrades Tenant A to Pro (Unlimited users: maxTechnicians = 999999)
assertPass(
  '31e. Super Admin upgrades Tenant A to Pro (unlimited users)',
  await apiPatch(
    `businesses/${bizA}`,
    {
      entitlements: {
        planId: 'pro',
        status: 'active',
        maxCustomers: 50000,
        maxMonthlyJobs: 10000,
        maxMonthlyQuotations: 5000,
        maxMonthlyInvoices: 5000,
        maxTechnicians: 999999,
        customBranding: true,
        advancedReminders: true,
        detailedReports: true,
        extendedBackup: true,
      },
      updatedAt: nowIso,
    },
    ['entitlements', 'updatedAt'],
    adminTok,
  ),
);

// 31f. On Pro plan, Business Owner adds Normal User (staff) AND Company Admin freely
assertPass(
  '31f. Pro plan owner adds Normal User (staff) seat',
  await apiCreate(
    'memberships',
    `${bizA}_${staffUid}`,
    {
      membershipId: `${bizA}_${staffUid}`,
      businessId: bizA,
      uid: staffUid,
      email: staffEmail,
      displayName: 'Priya Office Staff',
      role: 'staff',
      status: 'active',
      technicianId: null,
      invitedByUid: ownerUid,
      joinedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);
assertPass(
  '31g. Pro plan owner adds Company Admin seat',
  await apiCreate(
    'memberships',
    `${bizA}_admin_staff_02`,
    {
      membershipId: `${bizA}_admin_staff_02`,
      businessId: bizA,
      uid: 'admin_staff_02',
      email: 'opsadmin@zeroeb.com',
      displayName: 'Suresh Ops Admin',
      role: 'business_admin',
      status: 'invited',
      technicianId: null,
      invitedByUid: ownerUid,
      joinedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 31h. Normal User (staff) can create customers, but CANNOT edit business settings or manage company staff
assertPass(
  '31h. Normal User (staff) creates a customer cleanly',
  await apiCreate(
    'customers',
    'cust_by_staff',
    {
      customerId: 'cust_by_staff',
      businessId: bizA,
      name: 'Anita Sharma',
      phone: '+919840033333',
      address: { line1: '22 Adyar', city: 'Chennai', state: 'TN', postalCode: '600020', country: 'IN' },
      customerType: 'residential',
      equipmentProfiles: [],
      totalJobsCount: 0,
      isArchived: false,
      createdByUid: staffUid,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    staffTok,
  ),
);
assertDenied(
  '31i. Normal User (staff) cannot edit business settings',
  await apiPatch(`businesses/${bizA}`, { name: 'Hijacked Name', updatedAt: nowIso }, ['name', 'updatedAt'], staffTok),
);
assertPass(
  '31j. Owner updates staff role & revokes access cleanly',
  await apiPatch(`memberships/${bizA}_admin_staff_02`, { status: 'revoked', updatedAt: nowIso }, ['status', 'updatedAt'], ownerTok),
);

// 31k. Cross-tenant membership ID spoofing attack (Pro manager targeting victim bizB doc ID) MUST BE 403
assertDenied(
  '31k. Cross-tenant membership ID spoofing ({bizB}_{attackerUid} with businessId=bizA)',
  await apiCreate(
    'memberships',
    `${bizB}_${ownerUid}`,
    {
      membershipId: `${bizB}_${ownerUid}`,
      businessId: bizA,
      uid: ownerUid,
      email: ownerEmail,
      displayName: 'Spoofing Attacker',
      role: 'business_admin',
      status: 'active',
      technicianId: null,
      invitedByUid: ownerUid,
      joinedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    ownerTok,
  ),
);

// 31l. Mutating invitedByUid on membership update MUST BE 403
assertDenied(
  '31l. Manager tampering with invitedByUid on staff update',
  await apiPatch(
    `memberships/${bizA}_admin_staff_02`,
    { invitedByUid: 'forged_uid', updatedAt: nowIso },
    ['invitedByUid', 'updatedAt'],
    ownerTok,
  ),
);

// 31m. Injecting cross-tenant technicianId on membership update MUST BE 403
assertDenied(
  '31m. Manager injecting cross-tenant technicianId on staff update',
  await apiPatch(
    `memberships/${bizA}_${staffUid}`,
    { technicianId: 'tech_biz_b_owner', updatedAt: nowIso },
    ['technicianId', 'updatedAt'],
    ownerTok,
  ),
);

// 31n. Atomic Pro Field Technician invite (membership + technician profile in one batch)
const proTechUid = 'usr_pro_tech_01';
const proTechId = 'tech_pro_01';
assertPass(
  '31n. Pro plan owner atomically adds Field Technician membership + profile',
  await apiCommit(
    [
      {
        update: {
          name: `${BASE_DOC_PATH}/memberships/${bizA}_${proTechUid}`,
          fields: toFsFields({
            membershipId: `${bizA}_${proTechUid}`,
            businessId: bizA,
            uid: proTechUid,
            email: 'techpro@zeroeb.com',
            displayName: 'Karthik Field Tech',
            role: 'technician',
            status: 'invited',
            technicianId: proTechId,
            invitedByUid: ownerUid,
            joinedAt: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          }),
        },
        currentDocument: { exists: false },
      },
      {
        update: {
          name: `${BASE_DOC_PATH}/technicians/${proTechId}`,
          fields: toFsFields({
            technicianId: proTechId,
            businessId: bizA,
            uid: null,
            name: 'Karthik Field Tech',
            phone: '+919840099999',
            email: 'techpro@zeroeb.com',
            skills: ['Solar', 'HVAC'],
            availabilityStatus: 'available',
            activeJobsCount: 0,
            completedJobsCount: 0,
            isActive: true,
            createdAt: nowIso,
            updatedAt: nowIso,
          }),
        },
        currentDocument: { exists: false },
      },
    ],
    ownerTok,
  ),
);

// 31o. Super Admin writes canonical subscription record (valid IN/INR pairing)
assertPass(
  '31o. Super Admin syncs canonical subscriptions/{bizA} record',
  await apiCreate(
    'subscriptions',
    bizA,
    {
      businessId: bizA,
      planId: 'pro',
      billingInterval: 'monthly',
      provider: 'none',
      providerCustomerId: null,
      providerSubscriptionId: null,
      providerProductId: null,
      country: 'IN',
      currency: 'INR',
      priceMinor: 29900,
      status: 'active',
      currentPeriodStart: nowIso,
      currentPeriodEnd: nowIso,
      trialEnd: null,
      gracePeriodEnd: null,
      cancelAtPeriodEnd: false,
      canceledAt: null,
      lastVerifiedAt: nowIso,
      updatedAt: nowIso,
    },
    adminTok,
  ),
);

const passed = results.filter((r) => r.pass).length;
const failed = results.filter((r) => !r.pass).length;
console.log(`\n=== SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED ===`);
if (failed > 0) process.exit(1);
