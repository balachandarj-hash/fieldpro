# FieldPro — AI-Powered Field Service Management SaaS Platform

> **"Manage your entire service business from one simple platform."**

FieldPro is a multi-tenant, self-service Field Service Management (FSM) SaaS platform engineered for independent HVAC technicians, AC repair businesses, small HVAC installation companies, and small field service teams across **India** and the **United States**, with an extensible architecture ready for solar installers, electricians, plumbers, and general maintenance providers.

Both the **Responsive Web Application (Next.js)** and **Native Android Application (Flutter)** share a single Firebase & Google Cloud multi-tenant backend, unified authentication, central server-controlled subscription entitlements, and real-time cloud synchronization with offline-first Android support.

---

## Table of Contents

1. [Repository Structure](#repository-structure)
2. [Technology Stack](#technology-stack)
3. [Environment Inspection Summary](#environment-inspection-summary)
4. [Environments & Secret Management](#environments--secret-management)
5. [Documentation Index](#documentation-index)
6. [External Service Dependencies & Credentials Required](#external-service-dependencies--credentials-required)

---

## Repository Structure

```text
fieldpro/
├── apps/
│   ├── web/                       # Next.js (App Router), React, TypeScript, Tailwind CSS, PWA
│   └── mobile/                    # Flutter (Material 3, Dart), Android native notifications & offline sync
├── backend/
│   ├── functions/                 # Firebase Cloud Functions (Gen 2, TypeScript) — API, webhooks, AI, automation
│   ├── firestore/                 # firestore.rules, firestore.indexes.json, security rule tests
│   └── storage/                   # storage.rules (tenant-isolated media & PDFs)
├── packages/
│   ├── shared_models/             # Canonical TypeScript data models & JSON Schemas (synced with Dart models)
│   ├── validation/                # Zod schemas & field validators shared by web and backend
│   └── business_rules/            # Plan quotas, pricing/tax helpers, job/quote/invoice state machines
├── automation/
│   ├── workflows/                 # Cloud Scheduler definitions, lifecycle trigger specs, onboarding flows
│   └── email_templates/           # 10 transactional & lifecycle HTML/text email templates (INR/USD aware)
├── documentation/
│   ├── architecture/              # UI/UX wireframes, design system tokens, ADRs
│   ├── api/                       # Callable/HTTP Cloud Function & webhook API specs
│   ├── deployment/                # Credentials checklist, environment setup, release runbooks
│   └── testing/                   # Test strategy, Firestore security test matrix, QA checklists
├── .github/
│   └── workflows/                 # CI/CD pipelines (lint, test, rules tests, staging auto-deploy, prod gates)
├── README.md
├── ARCHITECTURE.md
├── DATABASE_SCHEMA.md
├── SECURITY_PLAN.md
├── PAYMENT_ARCHITECTURE.md
├── AUTOMATION_WORKFLOWS.md
├── DEVELOPMENT_ROADMAP.md
└── IMPLEMENTATION_STATUS.md
```

---

## Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Web App** | Next.js (App Router), React, TypeScript, Tailwind CSS, PWA | Marketing site, self-service funnel, business SaaS dashboard, owner admin dashboard |
| **Android App** | Flutter 3.50, Dart 3.14, Material 3 | Technician & owner mobile app, offline-first jobs, photo uploads, PDF quotes/invoices, push alerts |
| **Auth & Security** | Firebase Authentication, Custom Claims, Firebase App Check | Email/password + Google Sign-In, email verification, RBAC, abuse protection |
| **Database & Storage** | Cloud Firestore (Enterprise/Native), Firebase Storage | Multi-tenant real-time database, offline cache, before/after job photos, generated PDFs |
| **Compute & Automation** | Firebase Cloud Functions (Gen 2 / Cloud Run), Cloud Scheduler, Cloud Pub/Sub | Server-side entitlements, payment webhooks, PDF/email triggers, scheduled reminders |
| **Messaging & Analytics** | Firebase Cloud Messaging (FCM), Firebase Analytics | Android/web push notifications, product funnel & retention telemetry |
| **AI Assistance** | Google Gemini API (via backend Cloud Functions only) | Grounded in-app support assistant, ticket triage, human-approved marketing drafts |
| **Payments** | Razorpay (India Web), Stripe (US Web), Google Play Billing (Android) | Regional & platform-compliant subscriptions synced to one central entitlement record |
| **CI/CD & DevOps** | GitHub Actions, Google Cloud Secret Manager | Automated testing, security rule validation, staging deploys, gated production releases |

---

## Environment Inspection Summary

Verified in the active development workspace (`/home/antigravity/fieldpro`) on **2026-12-20**:

| Tool / SDK | Status | Version / Details |
| :--- | :--- | :--- |
| **Node.js** | Installed | `v22.23.5` |
| **npm / pnpm / yarn** | Installed | `npm 12.2.2`, `pnpm 12.21.0`, `yarn 1.22.22` |
| **Git** | Installed | `2.56.1` (monorepo initialized on `main`) |
| **Flutter SDK** | Installed | `3.50.0` (stable channel, `/opt/flutter`) |
| **Dart SDK** | Installed | `3.14.0` (stable) |
| **Android Toolchain** | Ready | Android SDK `35.0.0` (`ANDROID_HOME=/opt/android-sdk`), OpenJDK `21.0.13` |
| **Google Cloud CLI (`gcloud`)** | Installed & Authenticated | `596.0.1` (`ecopower2026@gmail.com`) |
| **GitHub CLI (`gh`)** | Installed & Authenticated | `2.103.3` (`balachandarj-hash`) |
| **Docker** | Installed | `29.10.0` |
| **Python 3** | Installed | `3.12.16` |
| **Firebase CLI (`firebase`)** | Not installed locally | Use `gcloud` for Cloud Run, Firestore, Rules, and GCP operations; Firebase Emulators can be run via `npx firebase-tools` in CI/local test sandboxes when needed. |
| **Linux GTK Desktop libs** | Not installed | Not required for Android or Web builds (`flutter doctor` Android & Chrome checks passed). |

---

## Environments & Secret Management

FieldPro enforces strict separation across three isolated Google Cloud / Firebase projects:

| Environment | GCP/Firebase Project | Purpose | Deployment Trigger |
| :--- | :--- | :--- | :--- |
| **Development** | `fieldpro-dev` | Local dev, emulators, feature branches, synthetic test data | Local / PR ephemeral checks |
| **Staging** | `fieldpro-staging` | Pre-production verification, Razorpay/Stripe test modes, Play internal testing track | Automatic on merge to `main` after all CI tests pass |
| **Production** | `fieldpro-prod` | Live customer traffic (India & USA), live billing | Manual approval gate required in GitHub Actions |

- **Zero secrets in code or frontend bundles**: All API keys with write/billing privileges (`RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`, `GOOGLE_PLAY_SERVICE_ACCOUNT`, transactional email provider key) live exclusively in **Google Cloud Secret Manager** and are injected at runtime only into backend Cloud Functions.
- **No real customer data in dev/staging**: Synthetic seed scripts generate HVAC test fixtures for India (`INR`) and USA (`USD`).

---

## Documentation Index

| Document | Scope |
| :--- | :--- |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | End-to-end system architecture, web & Android layers, shared packages, offline sync, i18n/currency, cost estimates |
| [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) | Complete Firestore schema for all 15+ collections, indexes, denormalization, and tenant isolation keys |
| [SECURITY_PLAN.md](./SECURITY_PLAN.md) | Authentication, RBAC matrix, Firestore/Storage security rules design, App Check, rate limiting, DPDP/CCPA compliance |
| [PAYMENT_ARCHITECTURE.md](./PAYMENT_ARCHITECTURE.md) | Freemium entitlement engine, Razorpay/Stripe/Play Billing adapters, webhooks, idempotency, cross-platform sync |
| [AUTOMATION_WORKFLOWS.md](./AUTOMATION_WORKFLOWS.md) | Purchase funnel, onboarding wizard, Gemini AI support & escalation, marketing automation & 10 email templates |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phase 1–10 task breakdown, AI agent development workflow, CI/CD gates, timeline & dependencies |
| [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) | Live phase-by-phase tracker, deliverables checklist, and approval gate status |
| [documentation/architecture/UI_UX_WIREFRAMES.md](./documentation/architecture/UI_UX_WIREFRAMES.md) | Design system tokens, all 18 Web screens (desktop/tablet/mobile), and all 7 Android tabs + field workflows |
| [documentation/deployment/CREDENTIALS_AND_DEPENDENCIES.md](./documentation/deployment/CREDENTIALS_AND_DEPENDENCIES.md) | Complete list of external services, required Firebase/payment/AI/email credentials, and setup checklist |

---

## External Service Dependencies & Credentials Required

See [documentation/deployment/CREDENTIALS_AND_DEPENDENCIES.md](./documentation/deployment/CREDENTIALS_AND_DEPENDENCIES.md) for the complete credential matrix, environment variable names, and provisioning instructions across Firebase/GCP, Razorpay (India), Stripe (USA), Google Play Console, Google Gemini API, Transactional Email (Resend/Postmark/SendGrid), and GitHub Actions.
