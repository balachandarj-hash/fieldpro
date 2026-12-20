# FieldPro — External Dependencies & Required Credentials Checklist

All secret values MUST be stored in **Google Cloud Secret Manager** (for Cloud Functions) and **GitHub Actions Encrypted Secrets** (for CI/CD). **Never commit credentials or API secrets to Git or bundle them into Next.js (`NEXT_PUBLIC_*`) or Flutter client code.**

---

## 1. Google Cloud & Firebase (`dev`, `staging`, `prod`)

| Item | Visibility | Purpose | Needed By |
| :--- | :---: | :--- | :---: |
| `GCP_PROJECT_ID` (per env: `fieldpro-dev`, `fieldpro-staging`, `fieldpro-prod`) | Public/Config | Isolated Firebase & Cloud Run environments | Phase 2 |
| Firebase Web App Config (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`, `measurementId`) | Client-safe public config | Initializes Firebase Web SDK (protected by App Check & Security Rules) | Phase 2 |
| Android `google-services.json` (per env flavor) | Client-safe config (gitignored, injected in CI) | Initializes Firebase Android SDK & FCM | Phase 2 |
| Firebase App Check — **reCAPTCHA Enterprise Site Key** | Public Site Key + GCP API | Protects Web calls to Firestore/Storage/Functions | Phase 3 |
| Firebase App Check — **Play Integrity SHA-256 Fingerprints** | Config in Firebase Console | Protects Android calls against tampered binaries | Phase 3 |
| Cloud Run / Functions Service Account (IAM least privilege) | Managed Identity | Server-side Firestore Admin, Storage signing, Secret Manager access | Phase 3 |
| GitHub Actions Workload Identity Federation (WIF) Provider | CI Auth (keyless) | Deploys staging & gated production without long-lived JSON keys | Phase 2 |

---

## 2. Payment Providers

### A. Razorpay (India Web Subscriptions — INR)
| Credential / Config | Visibility | Purpose | Needed By |
| :--- | :---: | :--- | :---: |
| `RAZORPAY_KEY_ID` (Test & Live) | Public key | Opens Razorpay Checkout on India Web | Phase 6 |
| `RAZORPAY_KEY_SECRET` (Test & Live) | **Secret Manager ONLY** | Server-side subscription creation & payment verification | Phase 6 |
| `RAZORPAY_WEBHOOK_SECRET` (Test & Live) | **Secret Manager ONLY** | HMAC-SHA256 verification of `X-Razorpay-Signature` | Phase 6 |
| Razorpay Plan IDs (Monthly ₹299, Annual ₹2,990) | Firestore `platform_config/plans` | Configurable in Admin Dashboard without redeploys | Phase 6 |

### B. Stripe (United States Web Subscriptions — USD)
| Credential / Config | Visibility | Purpose | Needed By |
| :--- | :---: | :--- | :---: |
| `STRIPE_PUBLISHABLE_KEY` (Test & Live) | Public key | Client-side Stripe redirect / UI if needed | Phase 6 |
| `STRIPE_SECRET_KEY` (Test & Live) | **Secret Manager ONLY** | Checkout Sessions, Customer Portal, Refunds | Phase 6 |
| `STRIPE_WEBHOOK_SECRET` (`whsec_...`, Test & Live) | **Secret Manager ONLY** | Cryptographic verification of `Stripe-Signature` | Phase 6 |
| Stripe Price IDs (Monthly $9.99, Annual $99.90) | Firestore `platform_config/plans` | Configurable in Admin Dashboard without redeploys | Phase 6 |

### C. Google Play Console & Billing (Android Subscriptions)
| Credential / Config | Visibility | Purpose | Needed By |
| :--- | :---: | :--- | :---: |
| Google Play Developer Account ($25 one-time) | Account | App publishing, Play Integrity, Play Billing | Phase 6 |
| Android Upload Keystore (`keystore.jks` + passwords/alias) | **GitHub Prod Secrets ONLY** | Signing release AAB builds | Phase 9 |
| Play Developer API Service Account (`androidpublisher` scope) | **Secret Manager ONLY** | Server-side `purchases.subscriptionsv2.get` verification | Phase 6 |
| Cloud Pub/Sub Topic for **Play RTDN** | GCP Resource | Real-time renewal, grace-period, and cancellation notifications | Phase 6 |
| Play Subscription Product IDs (`fieldpro_pro_monthly`, `fieldpro_pro_annual`) | Firestore `platform_config/plans` | Linked to India & US localized Play pricing | Phase 6 |

---

## 3. AI & Transactional Email Services

| Service | Credential / Config | Visibility | Purpose | Needed By |
| :--- | :--- | :---: | :--- | :---: |
| **Google Gemini API** | `GEMINI_API_KEY` (or Vertex AI IAM on GCP) | **Secret Manager ONLY** | Grounded AI customer support assistant & draft marketing copy | Phase 7 |
| **Transactional Email** (Resend or Postmark) | `EMAIL_PROVIDER_API_KEY` + verified domain DNS (`SPF`, `DKIM`, `DMARC`) | **Secret Manager ONLY** | Sending all 10 transactional & lifecycle email templates | Phase 7 |
| **Custom Domain & DNS** | Domain registrar (e.g., `fieldpro.app` / `getfieldpro.com`) | DNS Records | Web app, branded email sender, Firebase Auth action links | Phase 9 |

---

## 4. Secret Management Verification Rules

1. Every backend secret is accessed via Firebase Functions v2 `defineSecret(...)` backed by Google Cloud Secret Manager.
2. `.env.example` templates document required non-secret variables only; real `.env*` files are strictly gitignored.
3. Gitleaks runs in GitHub Actions on every PR to block accidental credential commits.
