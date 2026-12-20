# FieldPro — Owner Admin Console & Analytics API Reference

## 1. Strict Authorization Model
Access to the Platform Owner Admin Console (`/admin`) and all administrative Cloud Functions is enforced across **three independent layers**:
1. **Firestore Security Rules (`firestore.rules`)**: `isAdmin()` requires `request.auth.token.email_verified == true && request.auth.token.email == 'ecopower2026@gmail.com'`. Regular business owners, admins, technicians, and unauthenticated users receive `PERMISSION_DENIED` on platform-wide list queries and `platform_config` writes.
2. **Cloud Functions RBAC (`backend/functions/src/admin/admin_service.ts`)**: `assertSuperAdminAuth(request.auth)` rejects any caller lacking a verified email plus either `request.auth.token.super_admin === true` or `ecopower2026@gmail.com`.
3. **Web UI Gate (`apps/web/src/app/(dashboard)/admin/page.tsx`)**: Non-admin visitors see a 403 shield page and never subscribe to platform collections; `DashboardShell` hides the Owner Admin sidebar link for non-admins.

## 2. Cloud Functions Endpoints (`us-east1`)

| Function | Trigger | Purpose | Audit Logged |
| :--- | :--- | :--- | :---: |
| `getAdminDashboardSnapshot` | `onCall` (Super Admin) | Aggregates live SaaS KPIs (MRR, IN/US revenue, churn, retention, usage, health) and updates `platform_config/daily_metrics`. | Read-only rollup |
| `adminUpdatePlanConfig` | `onCall` (Super Admin) | Validates and persists zero-deploy runtime pricing & quotas to `platform_config/plans`. | `admin.pricing_config_updated` |
| `adminUpdateFeatureFlags` | `onCall` (Super Admin) | Toggles `aiSupportEnabled`, `referralsEnabled`, `tamilBetaEnabled`, and optional `maintenanceBanner` in `platform_config/feature_flags`. | `admin.feature_flags_updated` |
| `adminRespondSupportTicket` | `onCall` (Super Admin) | Updates escalated ticket status, appends `support_agent` message, and dispatches user push/in-app alert. | `admin.support_ticket_updated` |
| `adminBroadcastNotification` | `onCall` (Super Admin) | Sends targeted platform announcements (`all` / `free` / `pro`) to active business owners via `notifications` + FCM. | `admin.system_notification_broadcast` |
| `rollupDailyPlatformMetrics` | `onSchedule` (`0 2 * * *` UTC) | Persists daily platform KPI snapshot into `platform_config/daily_metrics`. | Automated |

## 3. KPI Formulas
- **MRR (Monthly Recurring Revenue)**: Sums `pro` subscriptions in `active` or `grace_period` status, normalizing `annual` plans by `round(annualMinor / 12)`. Reported natively in `INR` (paise) and `USD` (cents), plus a USD-normalized total.
- **30-Day Pro Retention**: `proSubscriptions / (proSubscriptions + cancellations30d) * 100`.
- **System Health**: Reports `degraded` when 30-day webhook processing failure rate exceeds `5%` or any `critical` support ticket remains open (`escalated_open` / `in_review`); otherwise `healthy`.
