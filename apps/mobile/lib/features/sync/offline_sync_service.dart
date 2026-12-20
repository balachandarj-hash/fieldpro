import 'package:flutter_riverpod/flutter_riverpod.dart';

enum SyncItemStatus { queued, synced }

class AndroidNotificationChannelSpec {
  const AndroidNotificationChannelSpec({
    required this.id,
    required this.name,
    required this.description,
    required this.highImportance,
  });

  final String id;
  final String name;
  final String description;
  final bool highImportance;

  static const List<AndroidNotificationChannelSpec> defaults = [
    AndroidNotificationChannelSpec(
      id: 'job_assignments',
      name: 'Job Assignments & Updates',
      description: 'Real-time dispatch alerts when jobs are assigned or completed.',
      highImportance: true,
    ),
    AndroidNotificationChannelSpec(
      id: 'reminders',
      name: 'Follow-up & AMC Reminders',
      description: 'Scheduled field service follow-ups, AMC renewals, and due invoice reminders.',
      highImportance: true,
    ),
    AndroidNotificationChannelSpec(
      id: 'billing_alerts',
      name: 'Subscription & Billing',
      description: 'Payment confirmations, renewals, and grace period alerts.',
      highImportance: false,
    ),
    AndroidNotificationChannelSpec(
      id: 'support_updates',
      name: 'Support Updates',
      description: 'Replies on escalated support tickets.',
      highImportance: false,
    ),
  ];
}

class PendingPhotoUpload {
  const PendingPhotoUpload({
    required this.id,
    required this.jobId,
    required this.phase,
    required this.localFileName,
    required this.storagePath,
    required this.status,
    required this.createdAt,
  });

  final String id;
  final String jobId;
  final String phase; // 'before' | 'after'
  final String localFileName;
  final String storagePath;
  final SyncItemStatus status;
  final DateTime createdAt;

  PendingPhotoUpload copyWith({SyncItemStatus? status}) => PendingPhotoUpload(
        id: id,
        jobId: jobId,
        phase: phase,
        localFileName: localFileName,
        storagePath: storagePath,
        status: status ?? this.status,
        createdAt: createdAt,
      );
}

class AppNotificationItem {
  const AppNotificationItem({
    required this.id,
    required this.category,
    required this.title,
    required this.body,
    required this.isRead,
    required this.createdAt,
  });

  final String id;
  final String category;
  final String title;
  final String body;
  final bool isRead;
  final DateTime createdAt;

  AppNotificationItem copyWith({bool? isRead}) => AppNotificationItem(
        id: id,
        category: category,
        title: title,
        body: body,
        isRead: isRead ?? this.isRead,
        createdAt: createdAt,
      );
}

class ReminderItem {
  const ReminderItem({
    required this.id,
    required this.type,
    required this.title,
    required this.message,
    required this.dueAt,
    required this.completed,
  });

  final String id;
  final String type;
  final String title;
  final String message;
  final DateTime dueAt;
  final bool completed;

  ReminderItem copyWith({bool? completed}) => ReminderItem(
        id: id,
        type: type,
        title: title,
        message: message,
        dueAt: dueAt,
        completed: completed ?? this.completed,
      );
}

class SyncAndNotificationsState {
  const SyncAndNotificationsState({
    this.photoUploads = const [],
    this.notifications = const [],
    this.reminders = const [],
  });

  final List<PendingPhotoUpload> photoUploads;
  final List<AppNotificationItem> notifications;
  final List<ReminderItem> reminders;

  int get pendingPhotoCount =>
      photoUploads.where((p) => p.status == SyncItemStatus.queued).length;

  int get unreadNotificationCount => notifications.where((n) => !n.isRead).length;

  int photoCountForJob(String jobId, String phase) =>
      photoUploads.where((p) => p.jobId == jobId && p.phase == phase).length;

  SyncAndNotificationsState copyWith({
    List<PendingPhotoUpload>? photoUploads,
    List<AppNotificationItem>? notifications,
    List<ReminderItem>? reminders,
  }) =>
      SyncAndNotificationsState(
        photoUploads: photoUploads ?? this.photoUploads,
        notifications: notifications ?? this.notifications,
        reminders: reminders ?? this.reminders,
      );
}

class SyncAndNotificationsNotifier extends StateNotifier<SyncAndNotificationsState> {
  SyncAndNotificationsNotifier() : super(const SyncAndNotificationsState());

  int _seq = 1;

  /// Enqueues a compressed before/after service photo.
  /// Marks synced immediately if online, or queued for automatic retry when offline.
  String? enqueueJobPhoto({
    required String businessId,
    required String jobId,
    required String phase,
    required bool isOffline,
  }) {
    if (state.photoCountForJob(jobId, phase) >= 5) {
      return 'Maximum 5 $phase photos allowed per job.';
    }
    final id = 'photo_${_seq++}';
    final fileName = '${phase}_$id.jpg';
    final item = PendingPhotoUpload(
      id: id,
      jobId: jobId,
      phase: phase,
      localFileName: fileName,
      storagePath: 'businesses/$businessId/jobs/$jobId/$phase/$fileName',
      status: isOffline ? SyncItemStatus.queued : SyncItemStatus.synced,
      createdAt: DateTime.now(),
    );
    state = state.copyWith(photoUploads: [item, ...state.photoUploads]);
    return null;
  }

  /// Idempotently flushes all queued offline uploads once connectivity is restored.
  int flushPendingUploads() {
    var flushed = 0;
    final next = state.photoUploads.map((item) {
      if (item.status == SyncItemStatus.queued) {
        flushed += 1;
        return item.copyWith(status: SyncItemStatus.synced);
      }
      return item;
    }).toList();
    if (flushed > 0) {
      state = state.copyWith(photoUploads: next);
    }
    return flushed;
  }

  void addReminder({
    required String type,
    required String title,
    required String message,
    required DateTime dueAt,
  }) {
    final rem = ReminderItem(
      id: 'rem_${_seq++}',
      type: type,
      title: title.trim(),
      message: message.trim(),
      dueAt: dueAt,
      completed: false,
    );
    final ntf = AppNotificationItem(
      id: 'ntf_${_seq++}',
      category: 'reminder',
      title: 'Reminder Scheduled: ${rem.title}',
      body: rem.message,
      isRead: false,
      createdAt: DateTime.now(),
    );
    state = state.copyWith(
      reminders: [rem, ...state.reminders],
      notifications: [ntf, ...state.notifications],
    );
  }

  void markReminderCompleted(String reminderId) {
    state = state.copyWith(
      reminders: state.reminders
          .map((r) => r.id == reminderId ? r.copyWith(completed: true) : r)
          .toList(),
    );
  }

  void markNotificationRead(String notificationId) {
    state = state.copyWith(
      notifications: state.notifications
          .map((n) => n.id == notificationId ? n.copyWith(isRead: true) : n)
          .toList(),
    );
  }
}

final syncAndNotificationsProvider =
    StateNotifierProvider<SyncAndNotificationsNotifier, SyncAndNotificationsState>(
  (ref) => SyncAndNotificationsNotifier(),
);
