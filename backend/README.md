# FieldPro Multi-Tenant Backend (`backend/`)

Shared Firebase & Google Cloud backend serving both `apps/web` and `apps/mobile`.

## Components
- `backend/functions/` (`@fieldpro/functions`): Firebase Cloud Functions Gen 2 (TypeScript) targeting Firestore Enterprise database `fieldpro-db`.
  - `completeBusinessOnboarding`: Transactional tenant workspace provisioning (country/currency/GST-or-Sales-Tax, owner membership, Free subscription, audit log, custom claims).
  - `inviteBusinessMember`: RBAC + seat-quota-enforced team invitation handler.
- `backend/firestore/`: Composite indexes (`firestore.indexes.json`), mirrored `firestore.rules` (canonical copy at repo root [`firestore.rules`](../firestore.rules)), and cross-tenant security tests.
- `backend/storage/`: Tenant-isolated Firebase Storage rules (`storage.rules`) enforcing 5 MB JPEG/PNG/WebP limits on job photos/logos and server-only writes for PDFs.

## Active Development Cloud Environment
- **GCP / Firebase Project**: `omega-hydra-m3x0l` (Starter Tier, `us-east1`)
- **Firestore Enterprise Database**: `fieldpro-db`
- **Web App ID**: `1:973629841015:web:5e1710a16496bfe1c4f072`
- **Android App ID**: `1:973629841015:android:7cb298c17428a0fbc4f072`
