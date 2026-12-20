# FieldPro — Backup, Recovery & Incident Response Runbook

## 1. Recovery Objectives
- **Database**: Cloud Firestore Enterprise (`fieldpro-db`, region `us-east1`).
- **RPO (Recovery Point Objective)**: `<= 1 minute` via Firestore Point-in-Time Recovery (PITR) on upgraded production projects; `<= 24 hours` via scheduled daily exports.
- **RTO (Recovery Time Objective)**: `<= 60 minutes` for single-tenant restore or full database import.

## 2. Automated Backup Architecture
1. **Point-in-Time Recovery (PITR)**:
   - Enable 7-day PITR window on production `fieldpro-db` once billing is upgraded:
     ```bash
     gcloud firestore databases update \
       --database=fieldpro-db \
       --enable-pitr \
       --project="${PROD_PROJECT_ID}" --quiet
     ```
2. **Daily Scheduled Exports to GCS (30-Day Retention)**:
   - Dedicated versioned bucket `gs://${PROD_PROJECT_ID}-firestore-backups` in `us-east1` with lifecycle auto-delete after 30 days (90 days for `audit_logs` & `subscription_events`).
   - Cloud Scheduler runs daily at `03:00 UTC` calling `gcloud firestore export gs://${PROD_PROJECT_ID}-firestore-backups/$(date +%Y-%m-%d) --database=fieldpro-db`.
3. **Firebase Storage Object Versioning**:
   - Enable object versioning on `businesses/{businessId}/...` job photos and PDFs with 30-day noncurrent version retention.

## 3. Restore Procedures
### A. Point-in-Time / Snapshot Restore
```bash
# Always restore into a staging/recovery database first — NEVER overwrite production directly.
gcloud firestore databases restore \
  --source-backup="projects/${PROD_PROJECT_ID}/locations/us-east1/backups/${BACKUP_ID}" \
  --destination-database="fieldpro-recovery" \
  --project="${PROD_PROJECT_ID}" --quiet
```
Validate tenant counts and checksums in `fieldpro-recovery` before migrating affected tenant documents back.

### B. Security & Payment Incident Playbook
1. **Suspected Secret Compromise** (`RAZORPAY_*`, `STRIPE_*`, `GEMINI_API_KEY`, `UNSUBSCRIBE_SECRET`):
   - Rotate key in provider dashboard, add new version in Google Cloud Secret Manager, redeploy Cloud Functions, and disable compromised version.
2. **Webhook Outage or Replay**:
   - All payment webhooks (`razorpayWebhook`, `stripeWebhook`, `googlePlayRtdn`) are strictly idempotent on `subscription_events/{provider}_{providerEventId}`. Safe to replay missed events from Razorpay/Stripe dashboard.
3. **Emergency Tenant Suspension or Maintenance Banner**:
   - Super Admin sets `platform_config/feature_flags.maintenanceBanner` in `/admin` (appears live across all Web sessions within 2 seconds).

## 4. Data Export & Workspace Deletion (DPDP Act / CCPA)
- **Data Export**: Business Owners can download a complete JSON archive of their workspace (`business`, `customers`, `technicians`, `jobs`, `quotations`, `invoices`, `payments`, `reminders`) directly from `/settings`.
- **Workspace Deletion**: Business Owners submit a verified deletion request from `/settings` (`requestWorkspaceDeletion`), which logs an immutable `audit_logs` entry, marks the business `deletion_requested`, cancels active subscriptions at period end, and triggers automated purge after the 14-day legal cooling-off window (retaining anonymized statutory billing receipts where required by Indian GST / US tax law).
