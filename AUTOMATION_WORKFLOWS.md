# FieldPro — Automation, Onboarding, AI Support & Marketing Workflows

## 1. Automated End-to-End Customer Purchase Funnel

FieldPro is engineered for **zero-touch self-service SaaS acquisition** from first website visit to paid Pro activation on both Web and Android:

```mermaid
flowchart TD
    S1["1. Visitor lands on FieldPro Web (SEO / Referral / Ad)"] --> S2["2. Views Features & Geo-Aware Pricing (INR / USD)"]
    S2 --> S3["3. Registers (Email+Password or Google Sign-In)"]
    S3 --> S4["4. Email Verification (auto-verified for Google)"]
    S4 --> S5["5. Guided 5-Minute Business Onboarding Wizard"]
    S5 --> S6["6. Cloud Function auto-provisions Business Workspace\n(Country, Currency, Default HVAC Categories, Invoice & Quote Templates)"]
    S6 --> S7["7. Instant Free Plan Access + Welcome Email + Interactive Checklist"]
    S7 --> S8["8. Owner uses Web & Android App (Customers, Jobs, Quotes, Invoices)"]
    S8 --> S9["9. Automated Usage Monitor tracks Free Plan Quotas\n(25 customers, 30 jobs/mo, 10 quotes/mo, 10 invoices/mo)"]
    S9 --> S10["10. Contextual In-App & Email Upgrade Prompts\n(at 80% & 100% quota or Pro feature click)"]
    S10 --> S11["11. Selects Pro Monthly / Annual Plan"]
    S11 --> S12["12. Compliant Checkout\n(Razorpay IN Web | Stripe US Web | Play Billing Android)"]
    S12 --> S13["13. Backend Verifies Signature / Purchase Token"]
    S13 --> S14["14. Entitlement Activated Atomically in subscriptions/{businessId}"]
    S14 --> S15["15. Pro Features Unlocked Simultaneously on Web & Android"]
    S15 --> S16["16. Automated Payment Confirmation & Pro Welcome Email + Push"]
    S16 --> S17["17. Continuous Renewal, Grace-Period & Retention Monitoring"]
```

---

## 2. Automated 5-Minute Business Onboarding Wizard

Triggered automatically on first login when `users/{uid}.onboardingCompleted == false`:

| Step | Fields Collected | Automated Backend Action (`completeBusinessOnboarding`) |
| :---: | :--- | :--- |
| **Step 1: Business Identity** | Business name, business category (HVAC / AC Repair / Installation / etc.), country (`IN` / `US`), auto-selected currency (`INR` / `USD`) & timezone | Validates uniqueness/format, sets locale & tax profile (`GST` vs `Sales Tax`) |
| **Step 2: Contact & Location** | Business email, contact phone, business street/city/state/postal address | Formats address for PDF headers & regional phone defaults (`+91` / `+1`) |
| **Step 3: Team & Services** | Number of technicians, services offered (multi-select chips: AC Repair, Split/Central Install, Gas Refill, AMC, Duct Cleaning, etc.) | Seeds `defaultServiceCategories`, initial `technicians` owner profile, and default job checklists |
| **Step 4: Ready-to-Use Defaults** | Optional logo upload (preview) & invoice/quote prefix (`QT`, `INV`) | Creates `businesses/{businessId}`, `memberships/{businessId}_{uid}` (`business_owner`), Free `subscriptions/{businessId}`, default quotation/invoice templates, queues Welcome Email, and opens Dashboard with a 4-item Interactive Setup Checklist |

---

## 3. Event-Driven & Scheduled Backend Automations (`automation/workflows/`)

| Workflow | Trigger Type | Schedule / Event | Action |
| :--- | :--- | :--- | :--- |
| **User Onboarding Provisioning** | Callable Cloud Function | `completeBusinessOnboarding` | Creates tenant workspace, Free entitlement, audit log, triggers Email #1 & #3 |
| **First Quotation Milestone** | Firestore `onCreate` | `quotations/{id}` (when `monthlyQuotations == 1` & first-ever) | Sends Email #4 ("First Quotation Success") + celebrates in-app |
| **Free-Plan Usage Warning** | Firestore `onUpdate` | `businesses/{id}.usage` crosses 80% of any Free quota | Sends Email #5 + in-app contextual upgrade banner |
| **Quota Limit Upgrade Offer** | Callable / UI Guard | 100% Free limit hit or Pro feature clicked | Shows tailored upgrade modal; sends Email #6 (max 1 per 14 days, respects opt-out) |
| **Subscription Lifecycle Sync** | HTTP Webhooks / PubSub | Razorpay, Stripe, Play RTDN | Verifies payment, activates/renews/downgrades, sends Emails #7, #8, #9, or #10 |
| **Monthly Quota Rollover** | Cloud Scheduler | 1st of every month `00:05 UTC` | Resets `usage.monthlyJobs`, `monthlyQuotations`, `monthlyInvoices` for new billing period |
| **Follow-up & AMC Reminders** | Cloud Scheduler | Every 15 minutes | Queries `reminders` where `status == 'pending' && dueAt <= now`, dispatches FCM Push + Email + In-App notification |
| **Overdue Invoice Sweep** | Cloud Scheduler | Daily `06:00` local regional window | Marks unpaid invoices past `dueAt` as `overdue` and notifies owner |
| **Renewal Reminder** | Cloud Scheduler | Daily `09:00 UTC` | Emails annual/monthly subscribers 3 days (annual: 7 days) before renewal (Email #8) |
| **Grace Period Expiration** | Cloud Scheduler | Hourly | Transitions expired `grace_period` subscriptions to Free if payment not recovered |
| **Daily Admin KPI Rollup** | Cloud Scheduler | Daily `01:00 UTC` | Aggregates MRR, country revenue, retention, churn, active businesses into `platform_config/metrics_daily` |

---

## 4. AI Customer Support Assistant (Gemini API)

### Architecture & Guardrails
- **Execution Boundary**: Called **only** via authenticated Cloud Function (`askSupportAssistant`) using `GEMINI_API_KEY` from Google Cloud Secret Manager. Never called from Web or Android clients.
- **Knowledge Base Grounding**: Every prompt injects relevant chunks retrieved from FieldPro's official product documentation (`documentation/help_kb/`), covering:
  - Creating & managing customers and equipment profiles
  - Creating, assigning, and completing jobs (including offline sync & photos)
  - Generating and sharing PDF quotations and invoices
  - Recording payments and reading reports
  - Managing Free/Pro subscriptions across India Web, US Web, and Android
  - Troubleshooting common app/notification issues
- **Strict Non-Hallucination Policy**: System prompt explicitly instructs Gemini:
  - Answer **only** from verified FieldPro documentation and the caller's read-only workspace metadata (plan tier, country, role).
  - Never invent features, promise refunds, alter pricing, or speculate about internal security mechanisms.
  - Cite the exact FieldPro Help Guide section in every response (`citations[]`).
  - If confidence is low or the query falls outside documented features, offer one-click ticket escalation.

### Automatic Escalation Matrix
The backend classifier + Gemini structured output **immediately escalates** to a human-tracked support ticket (`support_conversations.status = "escalated_open"`) with priority assignment and Owner Admin notification for:

| Escalation Category | Priority | Trigger Examples |
| :--- | :---: | :--- |
| **Security Incident** | `critical` | Suspected account compromise, unauthorized data access, vulnerability report |
| **Account Ownership Dispute** | `high` | Lost owner access, business transfer request, disputed business owner role |
| **Billing Dispute / Double Charge** | `high` | Charged twice, unrecognized charge, failed Pro unlock after payment |
| **Refund Request** | `high` | Cancellation refund request (Razorpay / Stripe / Play Store guidance) |
| **Unresolved Technical Issue** | `normal` | Bug report, repeated crash/sync failure, or user clicks "Talk to Human Support" after 2 AI turns |

---

## 5. Marketing Automation & 10 Email Templates (`automation/email_templates/`)

### Compliance & Governance Rules
- **Consent & Unsubscribe**: Every non-transactional marketing/lifecycle email checks `users/{uid}.marketingConsent.emailOptIn == true`, includes a one-click signed unsubscribe link (`List-Unsubscribe` header + footer link), and includes physical business sender details (CAN-SPAM & India DPDP Act 2023 compliant).
- **Transactional vs. Marketing Separation**: Security, verification, payment receipts, payment failures, and cancellation notices are transactional; product tips, upgrade promos, and feedback/referral campaigns strictly honor marketing opt-out.
- **Human Approval Gate for AI Content**: AI-assisted marketing copy (SEO blog drafts, campaign emails, upgrade copy variants) can be generated into a `draft_pending_review` state only—**automated publishing without explicit owner approval is strictly disabled**.

### Required Email Template Catalog

| # | Template ID | Category | Trigger |
| :-: | :--- | :--- | :--- |
| 1 | `01_welcome` | Transactional / Onboarding | Business onboarding completed |
| 2 | `02_email_verification` | Transactional / Auth | New email/password registration |
| 3 | `03_first_login_guide` | Onboarding | 24 hours after signup if 0 customers/jobs created |
| 4 | `04_first_quotation_success` | Lifecycle (opt-in) | First quotation generated by the business |
| 5 | `05_free_plan_usage_warning` | Product Alert | Business reaches 80% of any Free plan monthly/total quota |
| 6 | `06_premium_upgrade_offer` | Marketing (opt-in) | Business hits 100% Free limit or high-engagement Day 14 |
| 7 | `07_payment_confirmation` | Transactional / Billing | First Pro payment or upgrade verified |
| 8 | `08_subscription_renewal` | Transactional / Billing | Upcoming renewal reminder & successful renewal receipt |
| 9 | `09_payment_failure` | Transactional / Billing | Failed recurring charge / grace period entry |
| 10 | `10_subscription_cancellation` | Transactional / Billing | Subscription canceled + downgrade date & data-safety notice |

### Additional Acquisition & Retention Loops
- **SEO Landing Pages**: Dedicated vertical & geo landing pages (`/hvac-software-india`, `/hvac-software-usa`, `/ac-repair-invoicing-app`) built in Next.js with rich schema markup.
- **Lead Capture**: Email demo/checklist lead magnet on landing page with double opt-in and attribution tags (`utm_source`, `utm_campaign`) carried through signup into `businesses.acquisitionSource`.
- **Referral Tracking**: Every business receives a unique `referralCode` (e.g., `FP-COOLAIR42`); referred signups link `referredByCode` for configurable referral rewards tracked in the Admin Dashboard.
- **Feedback Requests**: Triggered after 10 completed jobs (respecting opt-in) to capture NPS score and route detractors to support / promoters to Google Play review prompt.
