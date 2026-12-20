# FieldPro — Production Launch Checklist & Handoff Runbook

## 1. Live Infrastructure Summary (Current Active Deployment)

| Component | Target | Details |
| :--- | :--- | :--- |
| **GCP / Firebase Project** | `omega-hydra-m3x0l` | Region `us-east1` (Starter Tier sandbox; upgrade via `add-billing` for Cloud Functions Gen 2, Secret Manager, PITR, and multi-instance autoscaling) |
| **Firestore Enterprise DB** | `fieldpro-db` (`us-east1`) | Multi-tenant 16-collection schema; hardened `firestore.rules` audited **4/5 (Pass 5)** and released live (`c4ca0dd0-32a6-448b-9698-b3817e9b7d75`) |
| **Web Application (Cloud Run)** | `fieldpro-web` (`us-east1`) | Live at `https://fieldpro-web-973629841015.us-east1.run.app` (Next.js 15 standalone on `nodejs22`, all 26 routes compiled, PWA manifest, EN/TA localization, IN/US regional pricing) |
| **Firebase Web App** | `1:973629841015:web:5e1710a16496bfe1c4f072` | Google Sign-In & Email/Password enabled; Cloud Run live URL & `http://localhost` authorized |
| **Firebase Android App** | `1:973629841015:android:7cb298c17428a0fbc4f072` | Package `com.fieldpro.fieldpro_mobile` (Flutter 3.50, Material 3, Riverpod, offline photo queue, Play Billing) |
| **GitHub Repository** | `balachandarj-hash/fieldpro` | CI/CD pipelines for Web, Cloud Functions, Security Rules, Flutter Android, Staging auto-deploy, and manual-approval Production & Play Store release |

---

## 2. Production Go-Live Checklist (External Credentials & Paid Project Upgrade)

> **Security Rule**: Never place payment secrets or AI API keys in `.env` files committed to Git or inside Web/Android client bundles. Store all backend secrets strictly in **Google Cloud Secret Manager**.

### Step A — Upgrade Project or Provision Production GCP Project
- Upgrade `omega-hydra-m3x0l` to a billed Google Cloud project (or provision `fieldpro-prod`) to unlock:
  - Cloud Functions Gen 2 deployment (`backend/functions`)
  - Google Cloud Secret Manager (`defineSecret(...)`)
  - Cloud Scheduler (reminders, overdue invoice sweep, monthly quota rollover, grace-period expiry, daily KPI rollup)
  - Firestore 7-day PITR + daily GCS exports (`BACKUP_AND_RECOVERY_RUNBOOK.md`)
  - Cloud Run autoscaling (`--min-instances=1 --max-instances=20`)

### Step B — Populate Google Cloud Secret Manager
Create the following 8 secrets in Secret Manager before deploying `backend/functions`:

| Secret Name | Provider | Purpose |
| :--- | :--- | :--- |
| `RAZORPAY_KEY_ID` | Razorpay (India Live) | Subscription session creation (`createSubscriptionCheckout`) |
| `RAZORPAY_KEY_SECRET` | Razorpay (India Live) | Server-side API auth & checkout HMAC-SHA256 verification |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhooks | `X-Razorpay-Signature` HMAC verification (`razorpayWebhook`) |
| `STRIPE_SECRET_KEY` | Stripe (US Live) | Stripe Checkout & Billing Portal (`createSubscriptionCheckout`, `createBillingPortalSession`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe Webhooks | `Stripe-Signature` timestamped verification (`stripeWebhook`) |
| `GOOGLE_PLAY_ACCESS_TOKEN` | Google Play Console | Android Publisher v2 subscription verification & RTDN Pub/Sub handler |
| `GEMINI_API_KEY` | Google AI Studio / Vertex | Grounded AI customer support (`askSupportAssistant`, model `gemini-2.5-flash`) |
| `UNSUBSCRIBE_SECRET` | 32-byte random hex | HMAC-SHA256 one-click marketing email unsubscribe (`unsubscribeMarketingEmail`) |

### Step C — Configure Live Pricing IDs in Owner Admin Console (`/admin`)
1. Sign in at `<LIVE_URL>/admin` with the verified Super Admin account (`ecopower2026@gmail.com`).
2. Open **Pricing, Flags & Notices -> Dynamic Plan Pricing (Zero-Deploy)**:
   - Enter live **Razorpay Monthly Plan ID** (`₹299/mo`) and **Razorpay Annual Plan ID** (`₹2,990/yr`).
   - Enter live **Stripe Monthly Price ID** (`$9.99/mo`) and **Stripe Annual Price ID** (`$99.90/yr`).
   - Confirm Google Play SKUs (`fieldpro_pro_monthly`, `fieldpro_pro_annual`) match Play Console Monetize products.
3. Click **Save Runtime Plan Configuration** (updates `platform_config/plans` immediately across Web, Android, and checkout sessions with an immutable `audit_logs` entry).

### Step D — Configure Webhooks & Play Store Staged Rollout
1. **Razorpay Dashboard**: Register `https://us-east1-<PROJECT_ID>.cloudfunctions.net/razorpayWebhook` for `subscription.activated`, `subscription.charged`, `subscription.halted`, `subscription.cancelled`, `payment.failed`.
2. **Stripe Dashboard**: Register `https://us-east1-<PROJECT_ID>.cloudfunctions.net/stripeWebhook` for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`.
3. **Google Play Console**:
   - Connect Real-Time Developer Notifications (RTDN) to Pub/Sub topic `play-rtdn`.
   - Trigger `.github/workflows/release-android.yml` (manual reviewer approval required on `android-release` environment) to build the signed `.aab` and roll out `internal -> alpha -> 10% -> 50% -> 100% production`.
4. **Firebase App Check**: Register a ReCaptcha Enterprise site key and set `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` during Web build, then enforce App Check in Firebase Console.

### Step E — Post-Launch Smoke Tests (Use Synthetic Test Accounts Only)
- [ ] Sign in with Google on live Cloud Run URL -> complete 5-minute HVAC onboarding (India `INR` and US `USD`).
- [ ] Create customer -> assign service job -> upload Before/After photos -> create quotation -> 1-click convert to invoice -> download PDF -> record payment.
- [ ] Test Free-plan limit warning -> upgrade via test Razorpay / Stripe checkout -> verify `subscriptions/{businessId}` activates Pro across both Web & Android.
- [ ] Ask Gemini AI support a KB question and verify escalation ticket creation (`SUP-YYYY-NNNN`) appears in `/admin`.
- [ ] Verify JSON Workspace Export in `/settings`.
