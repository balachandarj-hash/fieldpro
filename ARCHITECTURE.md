# FieldPro — System Architecture

## 1. Architectural Vision & Principles

FieldPro is designed as a **single-backend, multi-tenant, event-driven SaaS platform** serving both a Responsive Web Application (Next.js) and a Native Android Application (Flutter).

### Core Architectural Principles

1. **Single Source of Truth**: Web and Android clients read and write the exact same Cloud Firestore database, Firebase Storage buckets, and Cloud Functions backend. Never split data models or business logic into disconnected silos.
2. **Server-Authoritative Security & Entitlements**: Plan quotas, feature flags, subscription status, billing webhooks, and tenant membership assignments are computed and mutated exclusively on the server (Cloud Functions) and enforced at the database layer via Firestore Security Rules.
3. **Offline-First Field Execution**: HVAC technicians frequently work in basements, rooftops, and rural service sites with poor cellular reception. The Flutter app uses Firestore's native local persistence cache plus an idempotent media upload queue so technicians can inspect jobs, update statuses, and capture before/after photos offline and synchronize automatically upon reconnection.
4. **Regional Multi-Currency Readiness**: Every business workspace stores `country` (`IN` | `US`), `currency` (`INR` | `USD`), `timezone`, `taxProfile` (GST for India / Sales Tax for USA), and `locale` (`en-IN`, `en-US`, with `ta-IN` Tamil i18n architecture built in from Phase 2).
5. **Adapter-Based Extensibility**: Payment gateways (Razorpay, Stripe, Google Play Billing), email providers, and AI models sit behind strict TypeScript interfaces so regional providers or models can evolve without touching core domain logic.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Clients["Client Applications"]
        Web["Responsive Web App / PWA\n(Next.js + React + Tailwind)"]
        AdminWeb["Platform Owner Admin Portal\n(/admin route - Super Admin RBAC)"]
        Android["Native Android App\n(Flutter + Material 3 + Offline Cache)"]
    end

    subgraph SecurityEdge["Security & Identity Edge"]
        Auth["Firebase Authentication\n(Email/Password + Google Sign-In\n+ Custom Claims)"]
        AppCheck["Firebase App Check\n(reCAPTCHA Enterprise / Play Integrity)"]
    end

    subgraph Backend["Firebase & Google Cloud Backend"]
        Firestore[("Cloud Firestore\n(Multi-Tenant DB, businessId isolated)")]
        Storage[("Firebase Storage\n(Job Photos, Logos, PDFs)")]
        Functions["Cloud Functions Gen 2 (TypeScript)\n- Onboarding & Tenant Provisioning\n- Entitlement & Quota Engine\n- Payment Adapters & Webhooks\n- PDF Generation Service\n- Gemini AI Support Gateway\n- Marketing & Email Automation"]
        Scheduler["Cloud Scheduler & Pub/Sub\n- Renewal / Usage Monitors\n- Follow-up Reminder Dispatch\n- Play Billing RTDN Listener"]
        FCM["Firebase Cloud Messaging (FCM)\n(Android & Web Push)"]
        Secrets["Google Cloud Secret Manager"]
    end

    subgraph External["External Integrations"]
        Razorpay["Razorpay API & Webhooks\n(India Web Subscriptions)"]
        Stripe["Stripe Checkout & Webhooks\n(US Web Subscriptions)"]
        PlayBilling["Google Play Billing & RTDN\n(Android Subscriptions)"]
        Gemini["Google Gemini API\n(AI Support & Drafts)"]
        Email["Transactional Email Provider\n(Resend / Postmark)"]
    end

    Web & AdminWeb & Android --> Auth
    Web & AdminWeb & Android --> AppCheck
    Web & AdminWeb & Android --> Firestore
    Web & AdminWeb & Android --> Storage
    Web & AdminWeb & Android --> Functions

    Functions --> Firestore
    Functions --> Storage
    Functions --> FCM
    Functions --> Secrets
    Scheduler --> Functions

    Functions <--> Razorpay
    Functions <--> Stripe
    Functions <--> PlayBilling
    Functions --> Gemini
    Functions --> Email
```

---

## 3. Application Layer Breakdown

### 3.1 Web Application (`apps/web`)
- **Framework**: Next.js (App Router), React 19, TypeScript (strict mode), Tailwind CSS, PWA manifest + service worker for installable desktop/mobile web experience.
- **Rendering Strategy**:
  - **Public Marketing & SEO Pages** (`/`, `/features`, `/pricing`, `/privacy`, `/terms`): Statically generated / ISR with structured JSON-LD metadata and country-aware pricing toggle (`IN / INR` vs `US / USD`).
  - **Authenticated Business Dashboard** (`/dashboard`, `/customers`, `/jobs`, `/technicians`, `/quotations`, `/invoices`, `/payments`, `/reports`, `/subscription`, `/settings`, `/support`): Client-hydrated with real-time Firestore listeners scoped strictly to the active `businessId`, backed by Server Actions / Cloud Functions for privileged writes.
  - **Onboarding Wizard** (`/onboarding`): 4-step guided workspace setup (< 5 minutes).
  - **Owner Admin Console** (`/admin/*`): Protected by `super_admin` custom claim + server-verified middleware; isolated navigation for MRR, country revenue, tenant search, plan pricing config, payment logs, and support escalation queues.
- **Hosting**: Containerized Next.js standalone server deployed to **Google Cloud Run** (`us-east1` or `asia-south1` per canonical region configuration) with HTTPS, auto-scaling, and zero-downtime staging -> production promotion.

### 3.2 Native Android Application (`apps/mobile`)
- **Framework**: Flutter 3.50, Dart 3.14, Material 3 (`ColorScheme.fromSeed` with FieldPro high-contrast industrial palette).
- **Architecture**: Feature-first Clean Architecture (`core/`, `features/{auth,dashboard,customers,jobs,quotations,invoices,notifications,settings,subscription}`).
- **State Management**: Riverpod (compile-time safe providers, clean stream integration with Firestore snapshots).
- **Navigation**: `go_router` with role-aware guards (`business_owner` / `business_admin` vs `technician`).
- **Offline & Performance Optimization (Low-Cost Android Devices)**:
  - Firestore offline persistence enabled with bounded cache size (`100 MB`).
  - Image compression (`flutter_image_compress`) before upload (max 1600px, ~75% JPEG quality, EXIF orientation normalized) to save bandwidth on 3G/4G networks.
  - Background upload queue (`workmanager` / local Hive/SQLite queue) for before/after service photos captured offline; retries idempotently when online.
  - Local PDF preview & share (`pdf` + `printing` + `share_plus` for WhatsApp/Email sharing, crucial for Indian & US field technicians), synced with canonical PDF stored in Firebase Storage.
- **Notifications**: `firebase_messaging` + `flutter_local_notifications` with Android Notification Channels (`job_assignments`, `reminders`, `billing_alerts`, `support_updates`).

### 3.3 Shared Packages (`packages/`)
To keep Web, Backend, and Android rules consistent:
- `packages/shared_models`: Canonical TypeScript interfaces, enums (`UserRole`, `JobStatus`, `QuotationStatus`, `InvoiceStatus`, `SubscriptionStatus`, `PlanTier`), currency/country types, and JSON Schema exports used to validate Dart model parity in CI.
- `packages/validation`: Zod validation schemas for customers, jobs, quotations, invoices, payments, onboarding payloads, and support tickets (shared across Next.js forms and Cloud Functions).
- `packages/business_rules`: Pure, deterministic TypeScript domain functions:
  - Plan quota evaluation (`canCreateCustomer`, `canCreateJob`, `canCreateQuotation`, `canCreateInvoice`).
  - Tax & totals calculator (India GST CGST/SGST/IGST split vs. US Sales Tax % calculation, discount & rounding rules).
  - Valid state transitions for jobs (`scheduled -> en_route -> in_progress -> completed -> invoiced`), quotations (`draft -> sent -> approved/rejected -> converted`), and invoices (`draft -> sent -> partially_paid -> paid -> overdue`).

### 3.4 Backend Services (`backend/`)
All privileged logic runs in **Firebase Cloud Functions (Gen 2)** using Node.js 22 + TypeScript:

| Service Module | Responsibilities |
| :--- | :--- |
| `auth-triggers` | Creates `users/{uid}` profile on signup, enforces email verification checks, synchronizes custom claims from `memberships`. |
| `onboarding` | Transactional workspace provisioning: creates `businesses/{businessId}`, `memberships/{businessId}_{uid}`, default HVAC service categories, invoice/quotation numbering prefixes, initial Free `subscriptions/{businessId}`, and triggers welcome sequence. |
| `entitlements` | Central quota enforcement (`checkAndIncrementUsage`), fair-use checks, and synchronization of `subscriptions/{businessId}` -> `businesses/{businessId}.entitlements`. |
| `payments` | Razorpay checkout/subscription creation & webhook handler; Stripe checkout/portal & webhook handler; Google Play purchase verification & Pub/Sub RTDN handler. |
| `documents` | Server-side canonical PDF generation for quotations and invoices (with Pro custom branding logo & footer), stored in tenant-isolated Storage paths with signed URLs. |
| `notifications` | Firestore trigger listeners dispatching FCM push notifications and transactional emails on job assignment, status update, payment confirmation, and due reminders. |
| `ai-support` | Gemini API gateway grounded in FieldPro product documentation, automatic escalation detector, ticket creation in `support_conversations`. |
| `admin` | Super-admin-only callables for global analytics aggregation, tenant lookup, plan pricing updates (`platform_config/plans`), and audit log exports. |
| `scheduler` | Cron jobs (Cloud Scheduler) for daily follow-up reminders, monthly Free-plan usage counter rollovers, grace-period expirations, and lifecycle email campaigns. |

---

## 4. Multi-Tenant & Role-Based Isolation Model

1. **Tenant Key**: Every business has a unique immutable `businessId`. Every tenant-scoped document (`customers`, `jobs`, `technicians`, `quotations`, `invoices`, `payments`, `reminders`, `subscriptions`, `notifications`, `support_conversations`, `audit_logs`) contains `businessId`.
2. **Membership Binding**: `memberships/{businessId}_{uid}` is the authoritative link between a user and a business, storing `role` (`business_owner`, `business_admin`, `technician`) and `status` (`active`, `invited`, `suspended`).
3. **Technician Scoping**: Technicians can only read/update jobs where `assignedTechnicianId == request.auth.uid` (or permitted business customers linked to their assigned jobs) and cannot read business financials, billing settings, or other technicians' private data.
4. **Zero Client Trust**: Client apps never set `role`, `planTier`, `subscriptionStatus`, or `entitlements`. All mutations pass through Firestore Security Rules and Cloud Functions.

---

## 5. Localization, Currency & Expansion Design

- **Countries at Launch**: India (`IN`, `INR ₹`, GST support, `Asia/Kolkata`) and United States (`US`, `USD $`, State Sales Tax support, US timezones).
- **Money Representation**: All monetary amounts are stored in **minor units (integer paise for INR, integer cents for USD)** alongside explicit `currency` (`"INR"` | `"USD"`) to eliminate floating-point rounding bugs in invoices, taxes, and MRR reports.
- **Language Support**: English (`en`) is primary across Web (`next-intl` / typed message dictionaries) and Android (Flutter `gen-l10n` ARB files). String keys are externalized from Day 1 so **Tamil (`ta`)** translations can be dropped in cleanly without UI refactors.
- **Industry Expansion**: Business categories (`hvac`, `ac_repair`, `solar`, `electrical`, `plumbing`, `general_maintenance`) drive default service templates and equipment fields (e.g., HVAC tonnage/refrigerant/model number), making future vertical expansion purely data-driven.

---

## 6. Initial Cloud Infrastructure & Operating Cost Estimate

> **Assumptions**: Early-stage launch (0–500 active businesses, ~2,000 MAU, ~50,000 jobs/month, ~20 GB photo/PDF storage, ~10,000 Gemini AI support queries/month). Actual spend scales linearly with active paid customers.

| Service / Component | Free Tier / Dev-Staging | Launch Production (0–500 Businesses) | Growth Scale (2,500 Businesses) | Notes |
| :--- | :---: | :---: | :---: | :--- |
| **Firebase Auth** | $0 (up to 50k MAU) | $0 | $0 | Email/password & Google Sign-In free up to 50,000 MAU |
| **Cloud Firestore** | $0–$5/mo | $15–$40/mo | $120–$250/mo | Reads/writes + offline cache reduces redundant reads |
| **Firebase Storage** | $0–$2/mo | $5–$15/mo | $40–$80/mo | Client-side JPEG compression keeps photo costs low |
| **Cloud Run (Web + Functions Gen 2)** | $0–$5/mo | $15–$45/mo | $100–$220/mo | Scales to zero in dev/staging; min-instances=1 in prod |
| **Cloud Scheduler & Pub/Sub** | $0 (3 free jobs) | $1–$5/mo | $5–$15/mo | Reminders, Play RTDN, lifecycle jobs |
| **Google Gemini API (Flash)** | $0–$5/mo | $5–$20/mo | $35–$90/mo | Gemini 2.5 Flash for grounded support + strict token caps |
| **Transactional Email (Resend/Postmark)** | $0 (3k/mo free) | $20/mo | $50–$90/mo | Dedicated domain DKIM/SPF/DMARC |
| **Domain, DNS & SSL** | — | $2/mo (~$20/yr) | $2/mo | Managed SSL included via Cloud Run |
| **Google Play Developer Account** | — | $25 one-time | — | Required for Android publishing & Play Billing |
| **Payment Gateway Fees** | 0% fixed | Variable (% per txn) | Variable (% per txn) | Razorpay ~2% (+GST), Stripe 2.9% + $0.30, Google Play 15% (first $1M/yr) |
| **Estimated Fixed Monthly Infra Total** | **$0–$17/mo** | **~$65–$150/mo** | **~$350–$750/mo** | Break-even at ~20–45 Pro users (US) or ~20–45 blended IN/US Pro users |
