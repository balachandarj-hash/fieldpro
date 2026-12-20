# FieldPro — Cloud Sync, Offline Media & Push Notifications (Phase 5)

## 1. Before & After Service Photo Pipeline

- **Tenant-Isolated Storage Paths**: `businesses/{businessId}/jobs/{jobId}/{before|after}/{fileName}.jpg` enforced by [`backend/storage/storage.rules`](../../backend/storage/storage.rules) (5 MB cap, `image/jpeg|png|webp`, verified business manager or assigned technician only).
- **Client-Side Compression (`apps/web/src/lib/media-service.ts`)**: Resizes images to max `1600px` and JPEG `0.78` quality before upload, minimizing cellular data usage for HVAC technicians.
- **Android Offline Photo Queue (`apps/mobile/lib/features/sync/offline_sync_service.dart`)**: Captures photos while offline into `SyncAndNotificationsNotifier` (`SyncItemStatus.queued`), enforces the 5-photo-per-phase schema cap (`firestore.rules`), and flushes uploads idempotently upon reconnection.

## 2. Event-Driven & Scheduled Notifications (`backend/functions`)

| Trigger / Function | Schedule / Event | Action |
| :--- | :--- | :--- |
| `onServiceJobWritten` | Firestore `jobs/{jobId}` write (`fieldpro-db`) | Sends FCM push (`job_assignments` channel) + in-app notification to newly assigned technician; notifies business owner upon job completion |
| `dispatchDueReminders` | Cloud Scheduler (`every 15 minutes`) | Queries `reminders` (`status == 'pending' && dueAt <= now`), dispatches FCM push (`reminders` channel) + in-app notification, marks reminder `sent` |
| `sweepOverdueInvoices` | Cloud Scheduler (Daily `06:00 UTC`) | Marks unpaid invoices past `dueAt` as `overdue` and notifies the business owner |
| FCM Token Hygiene | Inside `dispatchPushToUser` | Automatically prunes invalid/unregistered `fcmTokens` from `users/{uid}` |

## 3. Android Notification Channels
- `job_assignments` (High importance) — dispatch & completion alerts
- `reminders` (High importance) — follow-up & AMC renewal reminders
- `billing_alerts` (Default importance) — subscription & payment updates
- `support_updates` (Default importance) — escalated ticket responses
