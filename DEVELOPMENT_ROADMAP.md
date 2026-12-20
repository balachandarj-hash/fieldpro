# FieldPro — Development Roadmap, Agent Workflow & CI/CD Plan

## 1. AI Agent Development Workflow (Google Antigravity + GitHub)

FieldPro's development lifecycle is orchestrated across **9 specialized agent roles** working over GitHub PRs with strict guardrails:

| # | Agent Role | Primary Ownership | Allowed Scope |
| :-: | :--- | :--- | :--- |
| 1 | **Product Planning Agent** | PRDs, acceptance criteria, phase milestones, pricing/funnel requirements | `documentation/`, `DEVELOPMENT_ROADMAP.md`, `IMPLEMENTATION_STATUS.md` |
| 2 | **UI/UX Agent** | Design system tokens, responsive wireframes, accessibility (WCAG AA), i18n copy | `documentation/architecture/`, Tailwind/Material 3 themes |
| 3 | **React Web Development Agent** | Next.js pages, PWA, forms, real-time Firestore hooks, Admin UI | `apps/web/`, `packages/*` |
| 4 | **Flutter Android Development Agent** | Flutter Material 3 screens, offline cache/photo queue, FCM, Play Billing UI | `apps/mobile/` |
| 5 | **Firebase Backend Agent** | Cloud Functions Gen 2, Firestore/Storage rules, payment adapters, AI gateway | `backend/`, `packages/*`, `automation/` |
| 6 | **QA Testing Agent** | Unit tests, integration tests, E2E Playwright/Flutter tests, synthetic fixtures | `documentation/testing/`, `*.test.ts`, `*_test.dart` |
| 7 | **Security Review Agent** | Independent Firestore/Storage rules auditing (`>= 4/5` rubric), cross-tenant tests, threat modeling | Read-only audit + PR review findings (never self-approves) |
| 8 | **DevOps Agent** | GitHub Actions workflows, Cloud Run/Functions deploys, Secret Manager wiring, backups | `.github/workflows/`, `documentation/deployment/` |
| 9 | **Documentation Agent** | Keeps API docs, help knowledge base (used by Gemini AI), and module READMEs synced | `documentation/`, `README.md` |

### Non-Negotiable AI Governance Guardrails
- **Protected Paths (`CODEOWNERS`)**: Any PR modifying `backend/firestore/firestore.rules`, `backend/storage/storage.rules`, `backend/functions/src/payments/**`, or `.github/workflows/**` requires explicit human approval.
- **No Secret Overwrites**: AI agents never write or overwrite production secrets in Secret Manager or GitHub Production Environments.
- **No Test Bypassing**: CI status checks (lint, typecheck, unit tests, Firestore Rules security tests, secret scan) are required before merging to `main`.
- **Staging-First Promotion**: Every merge to `main` auto-deploys Web & Functions to **Staging**; **Production** web/backend deploys and **Google Play** releases require explicit manual approval in GitHub Actions.

---

## 2. CI/CD Pipeline Architecture (`.github/workflows/`)

| Workflow File | Trigger | Jobs & Checks |
| :--- | :--- | :--- |
| `ci-web-backend.yml` | PR & Push to `main` | `pnpm lint`, `tsc --noEmit`, unit tests (`packages/*`, `apps/web`, `backend/functions`), Next.js production build |
| `ci-security-rules.yml` | PR & Push to `main` | Firebase Emulator Firestore & Storage Rules cross-tenant isolation test suite, `npm audit`, Gitleaks secret scan |
| `ci-flutter-android.yml` | PR & Push to `main` | `dart format --set-exit-if-changed`, `flutter analyze`, `flutter test`, Android debug APK / release AAB verification build |
| `deploy-staging.yml` | Push to `main` (after CI passes) | Auto-deploy Web (Cloud Run staging), Cloud Functions (staging), Firestore/Storage Rules (staging), smoke tests |
| `deploy-production.yml` | Manual `workflow_dispatch` / Release tag | **Requires Human Environment Approval** -> Deploy Web, Functions, Rules to `fieldpro-prod` + health check & rollback guard |
| `release-android.yml` | Release tag `android-v*` | **Requires Human Approval** -> Signed AAB build -> Upload to Google Play Internal / Closed Testing / Production track |

---

## 3. 10-Phase Implementation Plan & Task Breakdown

> **Rule**: Build one phase at a time, test thoroughly, document, update `IMPLEMENTATION_STATUS.md`, and report completion before proceeding to the next phase.

### Phase 1: Project Architecture, Repository, UI Design System & Documentation *(Current Phase — Awaiting Approval)*
- [x] Inspect development environment (`Node 22`, `pnpm`, `Flutter 3.50`, `Dart 3.14`, `Android SDK 35`, `gcloud`, `gh`).
- [x] Initialize `fieldpro/` monorepo directory structure and Git repository.
- [x] Author `README.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `SECURITY_PLAN.md`, `PAYMENT_ARCHITECTURE.md`, `AUTOMATION_WORKFLOWS.md`, `DEVELOPMENT_ROADMAP.md`, `IMPLEMENTATION_STATUS.md`.
- [x] Create UI/UX wireframes (`documentation/architecture/UI_UX_WIREFRAMES.md`) and credentials/dependency checklist (`documentation/deployment/CREDENTIALS_AND_DEPENDENCIES.md`).
- [ ] **Approval Gate**: User reviews Phase 1 deliverables and approves proceeding to Phase 2.

### Phase 2: Web Application & Android Foundation *(Est. Weeks 1–2)*
- **Dependencies**: Phase 1 approval; GCP/Firebase `dev` project provisioned.
- **Tasks**:
  1. Configure `pnpm` workspace + shared packages (`packages/shared_models`, `packages/validation`, `packages/business_rules`) with unit tests.
  2. Scaffold Next.js App Router (`apps/web`) with Tailwind CSS, unified FieldPro design tokens, PWA manifest, responsive App Shell (desktop sidebar, tablet collapsible rail, mobile bottom nav), i18n dictionary (`en`, `ta` stub), and public Landing / Features / Pricing pages.
  3. Scaffold Flutter Android app (`apps/mobile`) with Material 3 FieldPro theme, Riverpod, `go_router`, 7-tab navigation shell, ARB i18n (`en`, `ta` stub), and mirrored Dart models + contract tests.
  4. Set up initial GitHub Actions CI (`ci-web-backend.yml`, `ci-flutter-android.yml`).

### Phase 3: Authentication, Business Onboarding & Multi-Tenant Backend *(Est. Weeks 3–4)*
- **Dependencies**: Firebase Auth (Email + Google Sign-In), Cloud Firestore, Firebase App Check configured in `dev` & `staging`.
- **Tasks**:
  1. Implement Firebase Auth flows on Web & Android (Registration, Google Sign-In, Email Verification gate, Login, Password Recovery).
  2. Build `completeBusinessOnboarding` Cloud Function + 4-step Onboarding Wizard (Web & Android) provisioning `businesses`, `memberships`, Free `subscriptions`, default HVAC categories, and invoice/quote defaults.
  3. Author `backend/firestore/firestore.rules` and `backend/storage/storage.rules` enforcing strict `businessId` isolation and RBAC (`super_admin`, `business_owner`, `business_admin`, `technician`).
  4. Run independent Security Review (`firebase-rules-auditor`, score >= 4/5) and write automated cross-tenant emulator security tests.

### Phase 4: Core FSM Modules — Customers, Jobs, Quotations & Invoices *(Est. Weeks 5–7)*
- **Dependencies**: Phase 3 complete.
- **Tasks**:
  1. **Customer Management** (Web & Android): CRUD, residential/commercial tags, HVAC equipment profiles, service history timeline, quota enforcement.
  2. **Technician Management** (Web): Invite flow, role assignment (`business_admin` / `technician`), availability status, active job counts.
  3. **Service Job Management** (Web & Android): Create/assign jobs, status workflow (`scheduled -> en_route -> in_progress -> completed`), checklists, before/after photo upload with compression.
  4. **Quotations & Invoices** (Web & Android): Line-item builder with INR GST / USD Sales Tax calculator (`packages/business_rules`), Quote -> Invoice 1-click conversion, server + client PDF generation with Pro branding support.
  5. **Payments & Basic Reports** (Web & Android): Record invoice payments (Cash/UPI/Bank/Card/Check), automatic balance/status updates, revenue & job summary dashboard.

### Phase 5: Shared Cloud Synchronization, Offline Mode & Notifications *(Est. Weeks 8–9)*
- **Dependencies**: Phase 4 complete; FCM configured.
- **Tasks**:
  1. Harden Flutter offline mode: Firestore 100 MB local cache, offline status banner, durable background upload queue for before/after photos.
  2. Verify real-time Web <-> Android synchronization across owner and technician devices under RBAC scoping.
  3. Implement `reminders` module (follow-ups, AMC renewals, overdue invoice alerts) + Cloud Scheduler dispatcher.
  4. Wire Firebase Cloud Messaging (FCM) with Android Notification Channels, deep-link routing, and in-app `notifications` center (Web & Android).

### Phase 6: Freemium Subscription Engine & Payment Integrations *(Est. Weeks 10–12)*
- **Dependencies**: Razorpay test/live keys, Stripe test/live keys, Google Play Console app + Play Billing test track.
- **Tasks**:
  1. Build server-controlled Entitlement Engine (`checkAndIncrementUsage`, monthly rollover scheduler, contextual 80%/100% upgrade prompts).
  2. Implement **Razorpay Adapter** (India Web checkout, signature verification, webhook handler, GST receipt metadata).
  3. Implement **Stripe Adapter** (USA Web Checkout, Customer Portal, webhook handler, dunning).
  4. Implement **Google Play Billing Adapter** (Android `in_app_purchase`, `subscriptionsv2.get` verification, Cloud Pub/Sub RTDN handler).
  5. Verify cross-platform sync (Web <-> Android), single-active-subscription guard, duplicate webhook idempotency, cancellations, grace periods, and refunds.

### Phase 7: AI Customer Support & Marketing Automation *(Est. Weeks 13–14)*
- **Dependencies**: Gemini API key in Secret Manager; Transactional Email domain verified (SPF/DKIM/DMARC).
- **Tasks**:
  1. Author official FieldPro Help Knowledge Base (`documentation/help_kb/`).
  2. Build Gemini AI Support Gateway Cloud Function (`askSupportAssistant`) with documentation grounding, non-hallucination guardrails, citation rendering, and automated escalation into tracked `support_conversations` tickets.
  3. Build all 10 responsive Email Templates (`automation/email_templates/`) and wire lifecycle triggers, referral tracking, lead capture, and unsubscribe compliance.
  4. Build Web & Android Help & Support screens (AI chat + ticket status tracker).

### Phase 8: Platform Owner Admin Dashboard & Advanced Analytics *(Est. Weeks 15–16)*
- **Dependencies**: Phases 6 & 7 complete.
- **Tasks**:
  1. Build secure `/admin` dashboard gated by `super_admin` custom claim + audit logging.
  2. Implement daily KPI aggregation (`platform_config/metrics_daily`): total businesses, active users, Free vs. Pro, MRR, revenue by country (`IN`/`US`), payment failures, cancellations, retention cohorts, acquisition sources, system health.
  3. Add Business search, Subscription lookup, Payment event inspector, Escalated support ticket workbench, and live Pricing / Feature Flag configuration editor.

### Phase 9: Automated Testing, Security Validation & Staging Hardening *(Est. Weeks 17–18)*
- **Dependencies**: Phases 2–8 complete.
- **Tasks**:
  1. Full E2E testing across Web (Playwright) and Android (Flutter integration tests) covering the entire self-service purchase funnel in both `INR` and `USD`.
  2. Final `firebase-rules-auditor` security review (`score >= 4/5`), penetration walkthrough, App Check enforcement verification, rate-limit load testing.
  3. Configure automated daily Firestore backups, Cloud Monitoring alerts, error reporting, Privacy Policy, Terms of Service, and self-service Data Export / Deletion flows.
  4. Deploy complete platform to **Staging** and execute full UAT sign-off.

### Phase 10: Production Launch *(Est. Week 19)*
- **Dependencies**: Staging UAT sign-off, live Razorpay/Stripe/Play Console approvals, human production approval gate.
- **Tasks**:
  1. Provision `fieldpro-prod` secrets, live webhook endpoints, custom domain + SSL, and Play Store production rollout (staged 10% -> 50% -> 100%).
  2. Execute live smoke verification ($1/₹1 internal test purchase & refund verification) and monitor dashboards for 72 hours post-launch.
