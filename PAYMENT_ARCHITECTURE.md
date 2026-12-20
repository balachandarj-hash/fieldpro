# FieldPro — Freemium Subscription & Payment Architecture

## 1. Core Principles

1. **Single Server-Controlled Entitlement Record**: Regardless of whether a business subscribes via **Razorpay (India Web)**, **Stripe (US Web)**, or **Google Play Billing (Android)**, every payment event reconciles into a single authoritative Firestore document: `subscriptions/{businessId}` (mirrored into `businesses/{businessId}.entitlements`).
2. **Never Trust Client Claims**: Client apps display plan badges and upgrade banners from the server-synced entitlement document, but every quota-gated mutation (`createCustomer`, `createJob`, `createQuotation`, `createInvoice`, `inviteTechnician`) is enforced server-side.
3. **Strict Platform & Regional Policy Compliance**:
   - **India Web**: Razorpay Subscriptions API + Checkout (INR, UPI AutoPay / Cards / e-Mandate compliant with RBI recurring payment guidelines, GST invoice fields).
   - **US Web**: Stripe Checkout + Stripe Billing Customer Portal (USD, cards / Apple Pay / Google Pay / Link, Stripe automatic receipts & tax calculation).
   - **Android App**: Google Play Billing Library v7+ exclusively for in-app digital subscription purchases, following Google Play Payments Policy (no external checkout links or steering inside the Android binary; existing Web Pro subscribers simply log in and automatically receive Pro access via cross-platform sync).
4. **Zero Card Storage**: FieldPro never touches, transmits, or stores raw card numbers, CVVs, or UPI PINs.
5. **Idempotency & Auditability**: Every webhook and Real-Time Developer Notification (RTDN) is logged atomically in `subscription_events/{provider}_{providerEventId}` before updating `subscriptions/{businessId}` so duplicate retries never double-credit or corrupt state.

---

## 2. Configurable Subscription Plans (`platform_config/plans`)

Pricing, intervals, trials, and quota limits live in Firestore (`platform_config/plans`) and are editable via the Owner Admin Dashboard without deploying code.

### Launch Configuration

| Feature / Quota | Free Plan | Pro Plan |
| :--- | :---: | :---: |
| **India Launch Pricing** | ₹0 / month | ₹299 / month (or ₹2,990 / year) |
| **USA Launch Pricing** | $0 / month | $9.99 / month (or $99.90 / year) |
| **Max Active Customers** | 25 | Unlimited *(fair-use: 50,000)* |
| **Max Service Jobs / Month** | 30 | Unlimited *(fair-use: 10,000/mo)* |
| **Max Quotations / Month** | 10 | Unlimited *(fair-use: 5,000/mo)* |
| **Max Invoices / Month** | 10 | Unlimited *(fair-use: 5,000/mo)* |
| **Technician Accounts** | 1 (Owner only) | Up to 10 included *(configurable)* |
| **Dashboard & Service History** | Basic | Advanced + Detailed Revenue & Tech Reports |
| **PDF Branding (Logo & Custom Footer)** | FieldPro Standard | Custom Business Branding |
| **Follow-up & AMC Reminders** | Basic manual | Advanced automated & recurring reminders |
| **Cloud Backup Retention** | 30 days | Extended 365-day backup retention |
| **Free Trial** | N/A | Configurable (e.g., 7 or 14 days, toggleable in Admin) |

---

## 3. Payment Adapter Architecture

All providers implement a unified backend TypeScript contract (`PaymentProviderAdapter`):

```ts
export interface PaymentProviderAdapter {
  readonly provider: 'razorpay' | 'stripe' | 'google_play';
  createCheckoutSession(params: CreateCheckoutInput): Promise<CheckoutSessionResult>;
  verifyPurchaseOrWebhook(rawBody: Buffer, headers: Record<string, string>): Promise<NormalizedSubscriptionEvent>;
  cancelSubscription(providerSubscriptionId: string, cancelAtPeriodEnd: boolean): Promise<void>;
  getSubscriptionStatus(providerSubscriptionId: string): Promise<NormalizedSubscriptionState>;
  issueRefund?(providerPaymentId: string, amountMinor?: number, reason?: string): Promise<RefundResult>;
}
```

### Routing Matrix

| Client Surface | Business Country | Checkout Provider | Management Surface |
| :--- | :---: | :--- | :--- |
| **Web App** | `IN` (India) | Razorpay Subscriptions Checkout | FieldPro Billing Page + Razorpay API |
| **Web App** | `US` (United States) | Stripe Checkout | Stripe Customer Portal |
| **Android App** | `IN` or `US` | Google Play Billing (`in_app_purchase`) | Google Play Subscriptions Manager |

> **Single-Active-Subscription Guard**: Before initiating a new checkout on Web or Android, the backend checks `subscriptions/{businessId}`. If an active paid subscription already exists on another provider (e.g., active on Google Play), checkout is blocked and the user is guided to manage their existing subscription to prevent accidental double-billing.

---

## 4. Provider-Specific Verification & Webhook Flows

### 4.1 Razorpay (India Web)
1. **Checkout Creation (`createRazorpaySubscription`)**: Authenticated `business_owner` calls Cloud Function -> loads current `IN` Razorpay Plan ID from `platform_config/plans` -> creates Razorpay Subscription with `notes: { businessId, ownerUid, env }` -> returns `subscription_id` & public `key_id` (never secret) to Next.js Razorpay Checkout modal.
2. **Immediate Callback Verification (`verifyRazorpayPayment`)**: After user completes checkout, frontend sends `razorpay_payment_id`, `razorpay_subscription_id`, `razorpay_signature`. Backend verifies HMAC-SHA256 signature and confirms status with Razorpay API before provisionally unlocking Pro.
3. **Authoritative Webhook (`razorpayWebhook`)**: Verifies `X-Razorpay-Signature` against raw request body using `RAZORPAY_WEBHOOK_SECRET` from Secret Manager. Handles:
   - `subscription.authenticated` / `subscription.activated` -> status `active`, unlock Pro.
   - `subscription.charged` -> renew period, log receipt, send confirmation email.
   - `payment.failed` / `subscription.pending` -> status `past_due` / `grace_period`, trigger dunning email & in-app alert.
   - `subscription.halted` / `subscription.cancelled` / `subscription.completed` -> downgrade cleanly to Free at period end (no data deleted; read-only excess protection).
   - `refund.processed` -> log refund in `subscription_events`, update entitlement if full cancellation refund.

### 4.2 Stripe (USA Web)
1. **Checkout Creation (`createStripeCheckoutSession`)**: Authenticated `business_owner` calls Cloud Function -> looks up/creates Stripe Customer (`metadata: { businessId }`) -> creates Stripe Checkout Session with `US` Price ID from `platform_config/plans` (supporting monthly/annual & optional trial) -> redirects browser to hosted Stripe Checkout URL.
2. **Self-Service Billing Portal (`createStripePortalSession`)**: Generates short-lived Stripe Customer Portal URL for card updates, annual/monthly switching, invoice PDF downloads, and cancellation.
3. **Authoritative Webhook (`stripeWebhook`)**: Verifies `Stripe-Signature` using `stripe.webhooks.constructEvent(rawBody, sig, STRIPE_WEBHOOK_SECRET)`. Handles:
   - `checkout.session.completed` -> bind `providerCustomerId` & `providerSubscriptionId`.
   - `customer.subscription.created` / `updated` -> sync `active`, `trialing`, `past_due`, `cancelAtPeriodEnd`, period timestamps.
   - `invoice.paid` -> record receipt event, send payment confirmation / renewal email.
   - `invoice.payment_failed` -> enter `past_due` / grace period, send payment failure email with Stripe Portal link.
   - `customer.subscription.deleted` -> transition to `expired` / Free entitlements.
   - `charge.refunded` -> log in `subscription_events` & `audit_logs`.

### 4.3 Google Play Billing (Android)
1. **In-App Purchase**: Flutter app loads subscription SKUs (`fieldpro_pro_monthly`, `fieldpro_pro_annual`) from Play Store using `in_app_purchase`, passing `obfuscatedAccountId = businessId` so Play links purchases to the business tenant.
2. **Server-Side Purchase Verification (`verifyGooglePlayPurchase`)**: Android sends `purchaseToken` and `productId` to Cloud Function -> backend calls **Google Play Developer API** (`androidpublisher.purchases.subscriptionsv2.get`) using a least-privilege service account -> validates `subscriptionState`, `expiryTime`, and `acknowledgementState` -> acknowledges the purchase server-side -> updates `subscriptions/{businessId}` -> Pro unlocks immediately on **both Android and Web**.
3. **Real-Time Developer Notifications (`googlePlayRtdnHandler`)**: Cloud Pub/Sub push subscription receives Play RTDN messages (`SUBSCRIPTION_RENEWED`, `SUBSCRIPTION_IN_GRACE_PERIOD`, `SUBSCRIPTION_ON_HOLD`, `SUBSCRIPTION_RECOVERED`, `SUBSCRIPTION_CANCELED`, `SUBSCRIPTION_REVOKED`, `SUBSCRIPTION_EXPIRED`) -> re-queries `subscriptionsv2.get` as authoritative truth -> updates `subscriptions/{businessId}` and logs `subscription_events`.

---

## 5. Subscription State Machine

```mermaid
stateDiagram-v2
    [*] --> free_active : Onboarding complete
    free_active --> trialing : Start Pro w/ trial
    free_active --> pro_active : Verified payment
    trialing --> pro_active : First charge succeeds
    trialing --> free_active : Trial canceled / expires
    pro_active --> grace_period : Renewal payment fails
    grace_period --> pro_active : Retry payment succeeds
    grace_period --> past_due : Grace window ends
    past_due --> pro_active : Payment recovered
    past_due --> expired : Dunning exhausted
    pro_active --> cancel_scheduled : User cancels (at period end)
    cancel_scheduled --> pro_active : User reactivates before end
    cancel_scheduled --> expired : Period ends
    expired --> free_active : Entitlements revert to Free (data preserved)
```

### Downgrade & Data Preservation Policy
When a Pro business downgrades or expires to Free:
- **Existing data is NEVER deleted.** All historical customers, jobs, quotations, and invoices remain viewable and exportable.
- Creating *new* records beyond Free quotas (`25` customers, `30` jobs/mo, `10` quotes/mo, `10` invoices/mo) is blocked with a clear, non-destructive upgrade prompt.
- Additional technician accounts beyond the Free seat limit are paused (owner chooses which technician stays active or upgrades back to Pro).

---

## 6. Idempotent Event Processing Sequence

```mermaid
sequenceDiagram
    participant Gateway as Razorpay / Stripe / Play RTDN
    participant Fn as Cloud Function Webhook
    participant DB as Firestore (Transaction)
    participant Notify as Email & FCM Service

    Gateway->>Fn: POST webhook / PubSub message
    Fn->>Fn: Verify cryptographic signature / OIDC token
    alt Invalid Signature
        Fn-->>Gateway: 401 Unauthorized (log alert)
    end
    Fn->>DB: Begin Transaction
    DB->>DB: Check subscription_events/{provider}_{eventId}
    alt Already Exists
        DB-->>Fn: Duplicate detected
        Fn-->>Gateway: 200 OK (idempotent no-op)
    else New Event
        DB->>DB: Write subscription_events/{provider}_{eventId}
        DB->>DB: Update subscriptions/{businessId}
        DB->>DB: Sync businesses/{businessId}.entitlements
        DB->>DB: Append audit_logs entry
        DB-->>Fn: Commit success
        Fn->>Notify: Send receipt email + FCM push (Pro unlocked / renewal / failure)
        Fn-->>Gateway: 200 OK
    end
```
