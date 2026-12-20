# FieldPro — QA, E2E Funnel & Security Validation Report

## 1. Security Control Verification Matrix

| Control | Implementation | Verification Method |
| :--- | :--- | :--- |
| **Strict Tenant Isolation** | Every business record carries `businessId`; `firestore.rules` checks active `memberships/{businessId}_{uid}` and cross-document foreign keys (`customerId`, `jobId`, `invoiceId`, `technicianId`, `currency`). | Automated Rules Audit (Pass 1–4) + `backend/firestore/firestore.rules.test.ts` |
| **Role-Based Access Control** | `super_admin`, `business_owner`, `business_admin`, `technician` enforced server-side in `firestore.rules` and Cloud Functions (`assertSuperAdminAuth`, `assertBusinessOwner`). | Unit tests (`admin_service.test.ts`, `onboarding.test.ts`) + Rules Audit |
| **Server-Only Entitlements** | `subscriptions/{businessId}`, `subscription_events/*`, `businesses.entitlements`, `businesses.usage`, and `audit_logs/*` deny all client writes. | `firestore.rules` + `payments.test.ts` + `purchase_funnel.test.ts` |
| **Payment Webhook Security** | HMAC-SHA256 verification (Razorpay), timestamped Stripe signature verification, Google Play Developer API v2 server lookup, idempotent event ledger. | `backend/functions/src/payments/payments.test.ts` |
| **AI Secret & Anti-Hallucination Guard** | `GEMINI_API_KEY` stored in Secret Manager (`defineSecret`), never shipped to clients; strict KB-grounded prompt + deterministic 5-category escalation classifier. | `backend/functions/src/ai/support_and_marketing.test.ts` |
| **App Check Protection** | Optional ReCaptcha Enterprise Firebase App Check initialized in `apps/web/src/lib/firebase.ts` when `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` is configured. | Code inspection & Staging smoke test |
| **Privacy & Data Portability (DPDP/CCPA)** | Self-service JSON Data Export and audited Workspace Deletion Request in `/settings` + `requestWorkspaceDeletion` Cloud Function. | `/settings` UI + `purchase_funnel.test.ts` |
| **CI/CD Guardrails** | Auto-deploy to Staging on verified `main` builds; manual GitHub Environment reviewer approvals required for Production and Android Play Store releases. | `.github/workflows/deploy-staging.yml`, `deploy-production.yml`, `release-android.yml` |

## 2. Automated Test Suites
1. **Shared Packages (`pnpm test:packages`)**: Plan definitions, Zod schemas, GST/Sales Tax integer minor-unit math, quota enforcement, job/invoice state transitions.
2. **Backend Cloud Functions (`pnpm functions:test`)**:
   - `onboarding.test.ts` — Multi-tenant atomic workspace creation (India GST / US Sales Tax).
   - `notifications.test.ts` — Job assignment alerts, reminder dispatch, overdue invoice sweep.
   - `payments.test.ts` — Razorpay/Stripe signature verification, idempotency, Play RTDN, cross-provider conflict blocking.
   - `support_and_marketing.test.ts` — KB grounding, 5-category escalation, XSS-safe email templates, marketing consent & HMAC unsubscribe.
   - `admin_service.test.ts` — Super Admin RBAC, MRR & annual normalization, retention, pricing validation.
   - `e2e/purchase_funnel.test.ts` — End-to-end automated customer journey from onboarding -> Free quota gate -> verified checkout -> Pro activation -> KPI rollup -> workspace deletion request.
3. **Android Flutter (`flutter analyze --fatal-infos && flutter test`)**: Shared Dart business rules, FSM workflow & PDF builder, offline photo queue & notification channels, Google Play Billing policy compliance.
4. **Web Playwright E2E (`apps/web/e2e/funnel.spec.ts`)**: Landing, pricing regional toggle (`IN` ₹299 / `US` \$9.99), auth pages, onboarding guard, and 403 Super Admin protection.
