# FieldPro — Security, Authentication & Tenant-Isolation Plan

## 1. Security Architecture Overview

FieldPro follows a **Defense-in-Depth, Zero-Client-Trust** security model. Authorization is enforced simultaneously at three layers:
1. **Identity & Device Integrity**: Firebase Authentication (verified emails + Google Sign-In) + Firebase App Check (reCAPTCHA Enterprise on Web, Play Integrity API on Android).
2. **Database & Storage Rules**: Strict `firestore.rules` and `storage.rules` enforcing `businessId` tenant isolation, RBAC, field-level immutability, and schema/size validation.
3. **Server-Side Business Logic**: Privileged workflows (onboarding, membership invites, quota-gated creation, payment verification, AI support, admin config) execute exclusively in Cloud Functions with validated ID tokens and server-side RBAC checks.

---

## 2. Authentication & Identity Design

### Supported Sign-In Methods
- **Email & Password** (Firebase Auth) — requires email verification (`email_verified == true`) before unlocking full workspace actions.
- **Google Sign-In** (OAuth 2.0 via Firebase Auth) — automatically verified by Google.
- **Password Recovery**: Firebase Auth password reset flow via branded action URLs.

### Custom Claims vs. Membership Documents
To avoid stale-token authorization bugs while keeping reads fast:
- **Firebase Auth Custom Claims** store lightweight routing hints (`platformRole: "super_admin" | "user"` and `activeBusinessId`).
- **Firestore `memberships/{businessId}_{uid}`** is the authoritative source of truth checked inside `firestore.rules` and Cloud Functions so role revocations or suspensions take effect **immediately** (0-second revocation latency, without waiting up to 1 hour for JWT expiry).

---

## 3. Role-Based Access Control (RBAC) Matrix

| Resource / Action | Super Admin | Business Owner | Business Admin | Technician | Other Tenant User |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `businesses` (Read own) | All | Own | Own | Limited subset* | **DENY** |
| `businesses` (Edit profile/branding) | Support override | Own (safe fields) | Own (safe fields) | **DENY** | **DENY** |
| `businesses.entitlements` / `usage` | Server only | **DENY (Write)** | **DENY (Write)** | **DENY** | **DENY** |
| `memberships` (Manage team/roles) | Server only | Via Cloud Fn | Invite tech only | **DENY** | **DENY** |
| `customers` (CRUD) | Read (audited) | Full (quota-checked) | Full (quota-checked) | Read assigned* | **DENY** |
| `jobs` (CRUD) | Read (audited) | Full (quota-checked) | Full (quota-checked) | Read & update assigned only | **DENY** |
| `technicians` (CRUD) | Read (audited) | Full | Full | Read own profile | **DENY** |
| `quotations` / `invoices` (CRUD) | Read (audited) | Full (quota-checked) | Full (quota-checked) | Read assigned job docs | **DENY** |
| `payments` (Record customer pay) | Read (audited) | Full | Full | Record on assigned job (opt.) | **DENY** |
| `reminders` | Read (audited) | Full | Full | Read/complete own | **DENY** |
| `subscriptions` | Read + Admin Fn | Read own only | Read own only | **DENY** | **DENY** |
| `subscription_events` | Read all | Read own receipts | **DENY** | **DENY** | **DENY** |
| `notifications` | Server write | Read/mark-read own | Read/mark-read own | Read/mark-read own | **DENY** |
| `support_conversations` | Read/respond all | Own business | Own business | Own conversations | **DENY** |
| `audit_logs` | Read all | Read own business | **DENY** | **DENY** | **DENY** |
| `platform_config` (Pricing/Flags) | Read + Admin Fn | Read public plans | Read public plans | Read public plans | Read public plans |

> \*Technicians receive customer snapshots embedded on their assigned `jobs` documents and can only query customers/jobs explicitly permitted for their `businessId` and assignment.

---

## 4. Firestore Security Rules Blueprint

Before any deployment, `./backend/firestore/firestore.rules` MUST be audited independently against the `firebase-score-rules` security rubric (score >= 4/5) and pass automated cross-tenant emulator tests.

### Mandatory Rule Invariants
1. **Default Deny**: `match /{document=**} { allow read, write: if false; }`.
2. **Helper Functions**:
   - `isSignedIn()`: `request.auth != null && request.auth.token.email_verified == true`.
   - `membership(businessId)`: `get(/databases/$(database)/documents/memberships/$(businessId + '_' + request.auth.uid))`.
   - `isActiveMember(businessId)`: `isSignedIn() && exists(...) && membership(businessId).data.status == 'active'`.
   - `hasBusinessRole(businessId, roles)`: `isActiveMember(businessId) && membership(businessId).data.role in roles`.
   - `isSuperAdmin()`: `isSignedIn() && request.auth.token.platformRole == 'super_admin'`.
3. **Immutable Tenant Key**: On `create`, `request.resource.data.businessId` MUST match a business where the caller has the required role. On `update`, `request.resource.data.businessId == resource.data.businessId` is strictly enforced (prevents cross-tenant record hijacking).
4. **Server-Only Collections**: Client `write` is unconditionally `false` for `subscriptions`, `subscription_events`, `audit_logs`, `platform_config`, and `memberships` (all managed via verified Cloud Functions).
5. **Protected Fields on `businesses`**: Client updates to `businesses/{businessId}` must use `.affectedKeys().hasOnly([...])` to block any modification to `entitlements`, `usage`, `ownerUid`, or `status`.
6. **Payload Schema & Size Bounds**: Every writable collection enforces explicit string length limits, allowed enum values, and non-negative integer amounts to prevent storage abuse and malformed data injection.

---

## 5. Firebase Storage Security Rules Blueprint

Tenant-scoped path hierarchy:
```text
businesses/{businessId}/branding/logo.{png|jpg|webp}
businesses/{businessId}/jobs/{jobId}/before/{fileName}
businesses/{businessId}/jobs/{jobId}/after/{fileName}
businesses/{businessId}/quotations/{quotationId}.pdf
businesses/{businessId}/invoices/{invoiceId}.pdf
```

### Storage Controls
- **Tenant Isolation**: Reads and writes verify active membership in `{businessId}` (and for technicians, job assignment on job photo paths).
- **MIME Type & Size Enforcement**:
  - Job photos & logos: `image/jpeg`, `image/png`, `image/webp` only; max `5 MB` per file.
  - Generated PDFs: `application/pdf` only; written exclusively by backend Cloud Functions (`allow write: if false` for clients).
- **No Public Buckets**: Never set world-readable ACLs on customer photos or invoices. Sharing with end-customers uses short-lived signed URLs or direct client-side share sheet exports.

---

## 6. Application & API Security Controls

| Control | Implementation |
| :--- | :--- |
| **Firebase App Check** | Enforced on Firestore, Storage, and Callable Cloud Functions using reCAPTCHA Enterprise (Web) and Google Play Integrity (Android). |
| **Secret Management** | All third-party secrets stored in Google Cloud Secret Manager with IAM least-privilege access scoped to specific Cloud Functions service accounts. |
| **Webhook Verification** | Raw-body HMAC-SHA256 verification for Razorpay (`X-Razorpay-Signature`), Stripe SDK signature verification (`Stripe-Signature`), and Google Cloud Pub/Sub OIDC JWT verification for Google Play RTDN. |
| **Rate Limiting** | Per-UID and per-IP rate limiting on AI support calls (e.g., 30 req/hr Free, 120 req/hr Pro), PDF generation, lead capture forms, and password/invite endpoints. |
| **Input Validation** | Shared Zod schemas (`packages/validation`) validate every API request before database writes; strict sanitization on PDF HTML templates to prevent XSS/SSRF. |
| **Audit Logging** | Immutable `audit_logs` records written on every admin action, role change, billing transition, export, and account deletion. |
| **Privacy & Compliance** | Self-service Data Export (JSON/CSV bundle) and Account/Business Deletion workflow (30-day soft-delete grace or immediate erasure per legal requirements), aligned with **India DPDP Act 2023** and **US CCPA/CPRA**. Public Privacy Policy & Terms of Service pages linked from registration and footer. |
| **Backup & Recovery** | Automated daily Cloud Firestore scheduled exports to a versioned, CMEK/Google-managed encrypted GCS bucket (`30-day` retention; extended retention for Pro tier), with quarterly restore drills documented in `documentation/deployment/`. |

---

## 7. Automated Security Testing Requirements

Every PR modifying `firestore.rules`, `storage.rules`, or backend auth/payment functions runs automated tests against the Firebase Emulator Suite (`@firebase/rules-unit-testing`):
1. **Cross-Tenant Read/Write Block**: User from Business A attempts to `get`, `list`, `create`, `update`, and `delete` records belonging to Business B across all 15 collections -> MUST FAIL.
2. **Role Escalation Block**: Technician attempts to modify own `membership.role`, read `subscriptions`, read another technician's job, or edit `businesses` -> MUST FAIL.
3. **Entitlement Tampering Block**: Business Owner attempts to directly write `businesses/{id}.entitlements.planId = "pro"` or `subscriptions/{id}.status = "active"` -> MUST FAIL.
4. **Unauthenticated & Unverified Email Block**: Anonymous or unverified-email requests to business data -> MUST FAIL.
5. **Storage Cross-Tenant Block**: Business A user attempts to read or upload into `businesses/{businessB}/...` or upload executable/oversized files -> MUST FAIL.
