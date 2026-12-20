# FieldPro — Multi-Tenant Firestore Database Schema

## 1. Design Conventions

- **Database Engine**: Cloud Firestore (Native / Enterprise mode) shared identically by Web (`apps/web`), Android (`apps/mobile`), and Backend (`backend/functions`).
- **Tenant Isolation Key**: Every business-owned collection document MUST store `businessId: string` as a top-level immutable field.
- **Timestamps**: Stored as Firestore `Timestamp` (`createdAt`, `updatedAt`) using server timestamps (`FieldValue.serverTimestamp()`).
- **Monetary Values**: Stored as integers in **minor currency units** (`amountMinor`: paise for `INR`, cents for `USD`) with explicit `currency: "INR" | "USD"`.
- **Soft Deletes & Retention**: Financial records (`quotations`, `invoices`, `payments`, `audit_logs`, `subscription_events`) are never hard-deleted by users; soft-archiving (`isArchived: boolean`, `archivedAt: Timestamp | null`) preserves tax and billing integrity.
- **Deterministic Keys Where Needed**:
  - `users/{uid}` — matches Firebase Auth UID.
  - `memberships/{businessId}_{uid}` — enables O(1) security rule `get()` checks without collection queries.
  - `subscriptions/{businessId}` — guarantees a single canonical subscription record per business across Web and Android.
  - `subscription_events/{provider}_{providerEventId}` — guarantees webhook idempotency.

---

## 2. Entity Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ MEMBERSHIPS : has
    BUSINESSES ||--o{ MEMBERSHIPS : contains
    BUSINESSES ||--|| SUBSCRIPTIONS : governed_by
    SUBSCRIPTIONS ||--o{ SUBSCRIPTION_EVENTS : logs
    BUSINESSES ||--o{ TECHNICIANS : employs
    BUSINESSES ||--o{ CUSTOMERS : serves
    CUSTOMERS ||--o{ JOBS : requests
    TECHNICIANS ||--o{ JOBS : assigned_to
    JOBS ||--o{ QUOTATIONS : estimated_by
    JOBS ||--o{ INVOICES : billed_by
    INVOICES ||--o{ PAYMENTS : settled_by
    BUSINESSES ||--o{ REMINDERS : schedules
    BUSINESSES ||--o{ NOTIFICATIONS : emits
    BUSINESSES ||--o{ SUPPORT_CONVERSATIONS : opens
    BUSINESSES ||--o{ AUDIT_LOGS : records
```

---

## 3. Collection Specifications (15 Core + Platform Config)

### 3.1 `users/{uid}`
Global user identity profile (1:1 with Firebase Auth).
```json
{
  "uid": "string",
  "email": "string",
  "emailVerified": "boolean",
  "displayName": "string",
  "phone": "string | null",
  "photoUrl": "string | null",
  "preferredLocale": "en-IN | en-US | ta-IN",
  "defaultBusinessId": "string | null",
  "platformRole": "user | super_admin",
  "fcmTokens": ["string"],
  "marketingConsent": {
    "emailOptIn": "boolean",
    "updatedAt": "Timestamp"
  },
  "onboardingCompleted": "boolean",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```
- **Server-controlled fields**: `platformRole`, `emailVerified` (mirrored from Auth).

---

### 3.2 `businesses/{businessId}`
Tenant root document containing workspace configuration, branding, usage counters, and server-mirrored entitlement summary.
```json
{
  "businessId": "string",
  "name": "string",
  "category": "hvac | ac_repair | hvac_install | solar | electrical | plumbing | general_maintenance",
  "country": "IN | US",
  "currency": "INR | USD",
  "timezone": "Asia/Kolkata | America/New_York | ...",
  "email": "string",
  "phone": "string",
  "address": {
    "line1": "string",
    "line2": "string | null",
    "city": "string",
    "state": "string",
    "postalCode": "string",
    "country": "IN | US"
  },
  "servicesOffered": ["AC Repair", "HVAC Installation", "AMC Maintenance"],
  "defaultServiceCategories": ["Installation", "Repair", "Preventive Maintenance", "Gas Refill"],
  "taxSettings": {
    "taxLabel": "GST | Sales Tax",
    "taxId": "string | null",
    "defaultTaxRateBps": 1800
  },
  "documentSettings": {
    "quotationPrefix": "QT",
    "nextQuotationSeq": 1,
    "invoicePrefix": "INV",
    "nextInvoiceSeq": 1,
    "paymentTermsDays": 7,
    "footerNotes": "string | null",
    "logoStoragePath": "string | null"
  },
  "ownerUid": "string",
  "entitlements": {
    "planId": "free | pro",
    "status": "active | trialing | past_due | grace_period | canceled | expired",
    "maxCustomers": 25,
    "maxMonthlyJobs": 30,
    "maxMonthlyQuotations": 10,
    "maxMonthlyInvoices": 10,
    "maxTechnicians": 1,
    "customBranding": false,
    "advancedReminders": false,
    "detailedReports": false,
    "extendedBackup": false
  },
  "usage": {
    "periodKey": "2026-12",
    "totalCustomers": 0,
    "monthlyJobs": 0,
    "monthlyQuotations": 0,
    "monthlyInvoices": 0,
    "activeTechnicians": 1
  },
  "referralCode": "string",
  "referredByCode": "string | null",
  "acquisitionSource": "organic | referral | campaign | direct",
  "status": "active | suspended | pending_deletion",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```
- **Server-controlled fields**: `entitlements`, `usage`, `status`, `ownerUid`.

---

### 3.3 `memberships/{businessId}_{uid}`
Authoritative RBAC join record for multi-tenant access control.
```json
{
  "membershipId": "{businessId}_{uid}",
  "businessId": "string",
  "uid": "string",
  "email": "string",
  "displayName": "string",
  "role": "business_owner | business_admin | technician",
  "status": "active | invited | revoked",
  "technicianId": "string | null",
  "invitedByUid": "string | null",
  "joinedAt": "Timestamp | null",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```
- **Server-controlled**: All role escalations, invitations, and revocations execute via Cloud Functions and trigger Auth Custom Claims refresh.

---

### 3.4 `customers/{customerId}`
End-customers served by a FieldPro business.
```json
{
  "customerId": "string",
  "businessId": "string",
  "name": "string",
  "phone": "string",
  "alternatePhone": "string | null",
  "email": "string | null",
  "address": {
    "line1": "string",
    "line2": "string | null",
    "city": "string",
    "state": "string",
    "postalCode": "string"
  },
  "customerType": "residential | commercial",
  "equipmentProfiles": [
    {
      "id": "string",
      "type": "Split AC | Central HVAC | Heat Pump",
      "brand": "string",
      "model": "string | null",
      "serialNumber": "string | null",
      "capacity": "1.5 Ton | 3 Ton | null",
      "installedDate": "Timestamp | null"
    }
  ],
  "notes": "string | null",
  "totalJobsCount": 0,
  "lastServiceAt": "Timestamp | null",
  "isArchived": false,
  "createdByUid": "string",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.5 `technicians/{technicianId}`
Field technician profiles scoped to a business (linked to `uid` once invited user accepts).
```json
{
  "technicianId": "string",
  "businessId": "string",
  "uid": "string | null",
  "name": "string",
  "phone": "string",
  "email": "string",
  "skills": ["Split AC", "VRF Systems", "Ductwork"],
  "availabilityStatus": "available | on_job | off_duty",
  "activeJobsCount": 0,
  "completedJobsCount": 0,
  "isActive": true,
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.6 `jobs/{jobId}`
Core service jobs / work orders.
```json
{
  "jobId": "string",
  "businessId": "string",
  "jobNumber": "JOB-2026-0001",
  "customerId": "string",
  "customerNameSnapshot": "string",
  "customerPhoneSnapshot": "string",
  "serviceAddressSnapshot": "string",
  "title": "string",
  "serviceCategory": "Repair | Installation | Preventive Maintenance | Gas Refill",
  "description": "string",
  "priority": "low | normal | high | urgent",
  "status": "scheduled | en_route | in_progress | completed | canceled",
  "assignedTechnicianId": "string | null",
  "assignedTechnicianUid": "string | null",
  "assignedTechnicianName": "string | null",
  "scheduledStartAt": "Timestamp",
  "scheduledEndAt": "Timestamp | null",
  "startedAt": "Timestamp | null",
  "completedAt": "Timestamp | null",
  "checklist": [
    { "id": "string", "label": "string", "completed": "boolean" }
  ],
  "beforePhotos": [
    { "storagePath": "string", "caption": "string | null", "uploadedAt": "Timestamp", "uploadedByUid": "string" }
  ],
  "afterPhotos": [
    { "storagePath": "string", "caption": "string | null", "uploadedAt": "Timestamp", "uploadedByUid": "string" }
  ],
  "technicianNotes": "string | null",
  "quotationId": "string | null",
  "invoiceId": "string | null",
  "createdByUid": "string",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```
- **Technician Isolation**: Firestore rules restrict technician reads/updates to `assignedTechnicianUid == request.auth.uid` and disallow modifying billing/customer ownership fields.

---

### 3.7 `quotations/{quotationId}`
Customer estimates/quotes with line items, taxes, and PDF metadata.
```json
{
  "quotationId": "string",
  "businessId": "string",
  "quotationNumber": "QT-0001",
  "customerId": "string",
  "customerNameSnapshot": "string",
  "jobId": "string | null",
  "currency": "INR | USD",
  "lineItems": [
    {
      "id": "string",
      "description": "string",
      "quantity": 1,
      "unitPriceMinor": 150000,
      "taxRateBps": 1800,
      "lineTotalMinor": 150000
    }
  ],
  "subtotalMinor": 150000,
  "discountMinor": 0,
  "taxTotalMinor": 27000,
  "grandTotalMinor": 177000,
  "status": "draft | sent | approved | rejected | expired | converted",
  "validUntil": "Timestamp",
  "notes": "string | null",
  "pdfStoragePath": "string | null",
  "convertedInvoiceId": "string | null",
  "createdByUid": "string",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.8 `invoices/{invoiceId}`
Customer invoices with payment balance tracking and PDF storage link.
```json
{
  "invoiceId": "string",
  "businessId": "string",
  "invoiceNumber": "INV-0001",
  "customerId": "string",
  "customerNameSnapshot": "string",
  "jobId": "string | null",
  "quotationId": "string | null",
  "currency": "INR | USD",
  "lineItems": [
    {
      "id": "string",
      "description": "string",
      "quantity": 1,
      "unitPriceMinor": 150000,
      "taxRateBps": 1800,
      "lineTotalMinor": 150000
    }
  ],
  "subtotalMinor": 150000,
  "discountMinor": 0,
  "taxTotalMinor": 27000,
  "grandTotalMinor": 177000,
  "amountPaidMinor": 0,
  "amountDueMinor": 177000,
  "status": "draft | sent | partially_paid | paid | overdue | void",
  "issuedAt": "Timestamp",
  "dueAt": "Timestamp",
  "paidAt": "Timestamp | null",
  "notes": "string | null",
  "pdfStoragePath": "string | null",
  "createdByUid": "string",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.9 `payments/{paymentId}`
Payments recorded by businesses against customer invoices (Cash, UPI, Bank Transfer, Card, Check). *(SaaS subscription payments are tracked separately in `subscriptions` & `subscription_events`.)*
```json
{
  "paymentId": "string",
  "businessId": "string",
  "invoiceId": "string",
  "customerId": "string",
  "currency": "INR | USD",
  "amountMinor": 177000,
  "method": "cash | upi | bank_transfer | card | check | other",
  "referenceNumber": "string | null",
  "notes": "string | null",
  "paidAt": "Timestamp",
  "recordedByUid": "string",
  "createdAt": "Timestamp"
}
```

---

### 3.10 `reminders/{reminderId}`
Follow-up service reminders, AMC renewals, and invoice payment reminders.
```json
{
  "reminderId": "string",
  "businessId": "string",
  "type": "service_followup | amc_renewal | invoice_due | job_upcoming",
  "customerId": "string | null",
  "jobId": "string | null",
  "invoiceId": "string | null",
  "assignedUid": "string",
  "title": "string",
  "message": "string",
  "dueAt": "Timestamp",
  "channels": ["push", "email", "in_app"],
  "status": "pending | sent | completed | dismissed",
  "sentAt": "Timestamp | null",
  "createdByUid": "string",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.11 `subscriptions/{businessId}`
Single canonical server-controlled SaaS subscription record per business (synchronized across Web Razorpay, Web Stripe, and Android Google Play Billing).
```json
{
  "businessId": "string",
  "planId": "free | pro",
  "billingInterval": "none | monthly | annual",
  "provider": "none | razorpay | stripe | google_play",
  "providerCustomerId": "string | null",
  "providerSubscriptionId": "string | null",
  "providerProductId": "string | null",
  "country": "IN | US",
  "currency": "INR | USD",
  "priceMinor": 29900,
  "status": "active | trialing | past_due | grace_period | canceled | expired",
  "currentPeriodStart": "Timestamp | null",
  "currentPeriodEnd": "Timestamp | null",
  "trialEnd": "Timestamp | null",
  "gracePeriodEnd": "Timestamp | null",
  "cancelAtPeriodEnd": false,
  "canceledAt": "Timestamp | null",
  "lastVerifiedAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```
- **Access Control**: Read-only for `business_owner` and `business_admin` of that `businessId`; **zero client writes allowed**.

---

### 3.12 `subscription_events/{eventId}`
Immutable idempotency ledger and billing audit trail for every payment webhook, Play RTDN, refund, and plan change.
```json
{
  "eventId": "{provider}_{providerEventId}",
  "businessId": "string",
  "provider": "razorpay | stripe | google_play | system",
  "providerEventId": "string",
  "eventType": "subscription.activated | payment.captured | payment.failed | subscription.renewed | subscription.canceled | refund.processed | ...",
  "amountMinor": 29900,
  "currency": "INR | USD",
  "status": "processed | ignored_duplicate | failed",
  "signatureVerified": true,
  "payloadSummary": { "invoiceId": "string | null", "reason": "string | null" },
  "receivedAt": "Timestamp",
  "processedAt": "Timestamp"
}
```
- **Access Control**: Readable by `super_admin` and (sanitized receipt view) `business_owner`; **zero client writes allowed**.

---

### 3.13 `notifications/{notificationId}`
In-app and push notification log per user/business.
```json
{
  "notificationId": "string",
  "businessId": "string",
  "recipientUid": "string",
  "category": "job | quotation | invoice | payment | reminder | subscription | support | system",
  "title": "string",
  "body": "string",
  "deepLink": "/jobs/{jobId}",
  "isRead": false,
  "readAt": "Timestamp | null",
  "pushDispatched": true,
  "createdAt": "Timestamp"
}
```

---

### 3.14 `support_conversations/{conversationId}`
AI customer support chat sessions and escalated human support tickets.
```json
{
  "conversationId": "string",
  "businessId": "string",
  "userUid": "string",
  "ticketNumber": "SUP-2026-0001 | null",
  "subject": "string",
  "category": "how_to | billing_dispute | refund | security_incident | account_ownership | technical_issue",
  "status": "ai_active | escalated_open | in_review | resolved | closed",
  "priority": "low | normal | high | critical",
  "escalatedReason": "string | null",
  "messages": [
    {
      "id": "string",
      "sender": "user | ai_assistant | support_agent",
      "content": "string",
      "citations": ["string"],
      "createdAt": "Timestamp"
    }
  ],
  "assignedAdminUid": "string | null",
  "createdAt": "Timestamp",
  "updatedAt": "Timestamp"
}
```

---

### 3.15 `audit_logs/{logId}`
Append-only security, administrative, and sensitive-action audit log.
```json
{
  "logId": "string",
  "businessId": "string | null",
  "actorUid": "string",
  "actorRole": "super_admin | business_owner | business_admin | technician | system",
  "action": "business.created | member.role_changed | subscription.upgraded | pricing.updated | data.exported | data.deleted | support.escalated",
  "resourceType": "business | membership | subscription | invoice | platform_config | user",
  "resourceId": "string",
  "metadata": {},
  "ipHash": "string | null",
  "createdAt": "Timestamp"
}
```
- **Access Control**: Append-only from backend Cloud Functions; readable by `super_admin` (all) and `business_owner` (own `businessId` only). **Zero client writes or deletes.**

---

### 3.16 Supporting Platform Collection: `platform_config/{configId}`
Server- and Super-Admin-managed runtime configuration (no code redeploy needed to update pricing or feature flags):
- `platform_config/plans`: Free & Pro limits, launch pricing (`IN`: ₹0 / ₹299/mo / ₹2,990/yr; `US`: $0 / $9.99/mo / $99.90/yr), trial days, Razorpay Plan IDs, Stripe Price IDs, Google Play Product IDs.
- `platform_config/feature_flags`: Maintenance banner, AI support enabled flag, referral program toggle, Tamil beta toggle.
- `platform_config/metrics_daily/{YYYY-MM-DD}`: Pre-aggregated Owner Admin KPIs (total businesses, active users, free vs. Pro count, MRR by country, churn, payment failure rate).

---

## 4. Required Composite Indexes (`firestore.indexes.json`)

| Collection | Indexed Fields (Order) | Query Purpose |
| :--- | :--- | :--- |
| `customers` | `businessId ASC, isArchived ASC, name ASC` | Paginated active customer directory |
| `jobs` | `businessId ASC, status ASC, scheduledStartAt ASC` | Owner job board & calendar |
| `jobs` | `businessId ASC, assignedTechnicianUid ASC, scheduledStartAt ASC` | Technician "My Jobs" offline-synced view |
| `quotations` | `businessId ASC, status ASC, createdAt DESC` | Quotation list by status |
| `invoices` | `businessId ASC, status ASC, dueAt ASC` | Unpaid / overdue invoice tracking |
| `payments` | `businessId ASC, paidAt DESC` | Revenue & payment history reports |
| `reminders` | `status ASC, dueAt ASC` | Cloud Scheduler due-reminder dispatcher |
| `reminders` | `businessId ASC, assignedUid ASC, dueAt ASC` | User upcoming reminders list |
| `notifications` | `businessId ASC, recipientUid ASC, isRead ASC, createdAt DESC` | Unread notification badge & inbox |
| `support_conversations` | `businessId ASC, userUid ASC, updatedAt DESC` | Customer support history |
| `support_conversations` | `status ASC, priority DESC, updatedAt DESC` | Admin escalated support queue |
| `subscription_events` | `businessId ASC, receivedAt DESC` | Billing event history per business |
| `audit_logs` | `businessId ASC, createdAt DESC` | Tenant security activity log |
