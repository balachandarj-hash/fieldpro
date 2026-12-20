import 'package:flutter_test/flutter_test.dart';
import 'package:fieldpro_mobile/features/sync/offline_sync_service.dart';

void main() {
  group('Android Offline Photo Sync Queue & Notifications', () {
    test('queues before/after photos offline and flushes idempotently on reconnect', () {
      final notifier = SyncAndNotificationsNotifier();

      final err1 = notifier.enqueueJobPhoto(
        businessId: 'biz_1',
        jobId: 'job_1',
        phase: 'before',
        isOffline: true,
      );
      final err2 = notifier.enqueueJobPhoto(
        businessId: 'biz_1',
        jobId: 'job_1',
        phase: 'after',
        isOffline: true,
      );
      expect(err1, isNull);
      expect(err2, isNull);
      expect(notifier.state.pendingPhotoCount, 2);
      expect(notifier.state.photoCountForJob('job_1', 'before'), 1);
      expect(notifier.state.photoCountForJob('job_1', 'after'), 1);

      final flushed = notifier.flushPendingUploads();
      expect(flushed, 2);
      expect(notifier.state.pendingPhotoCount, 0);
      // Idempotent second flush does zero extra work
      expect(notifier.flushPendingUploads(), 0);
    });

    test('enforces max 5 photos per phase matching firestore.rules', () {
      final notifier = SyncAndNotificationsNotifier();
      for (var i = 0; i < 5; i++) {
        expect(
          notifier.enqueueJobPhoto(
            businessId: 'biz_1',
            jobId: 'job_2',
            phase: 'before',
            isOffline: false,
          ),
          isNull,
        );
      }
      final overflowErr = notifier.enqueueJobPhoto(
        businessId: 'biz_1',
        jobId: 'job_2',
        phase: 'before',
        isOffline: false,
      );
      expect(overflowErr, contains('Maximum 5'));
    });

    test('tracks reminders, unread notifications, and Android channels', () {
      final notifier = SyncAndNotificationsNotifier();
      notifier.addReminder(
        type: 'amc_renewal',
        title: 'AMC Renewal',
        message: 'Call customer',
        dueAt: DateTime.now().add(const Duration(days: 3)),
      );
      expect(notifier.state.reminders.length, 1);
      expect(notifier.state.unreadNotificationCount, 1);

      notifier.markNotificationRead(notifier.state.notifications.first.id);
      expect(notifier.state.unreadNotificationCount, 0);
      expect(AndroidNotificationChannelSpec.defaults.length, 4);
    });
  });
}
