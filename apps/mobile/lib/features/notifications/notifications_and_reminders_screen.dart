import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/theme/fieldpro_theme.dart';
import '../sync/offline_sync_service.dart';

class NotificationsAndRemindersScreen extends ConsumerWidget {
  const NotificationsAndRemindersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final syncState = ref.watch(syncAndNotificationsProvider);
    final prefs = ref.watch(appPreferencesProvider);

    return Scaffold(
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Notifications & Reminders',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),

          // Offline Sync Status Card
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Offline Cloud Sync Queue',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      Chip(
                        label: Text(
                          prefs.isOfflineSimulated
                              ? 'Offline (${syncState.pendingPhotoCount} queued)'
                              : 'Online (${syncState.pendingPhotoCount} pending)',
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    children: [
                      OutlinedButton(
                        onPressed: () =>
                            ref.read(appPreferencesProvider.notifier).toggleOfflineBanner(),
                        child: Text(
                          prefs.isOfflineSimulated ? 'Go Online' : 'Simulate Offline',
                        ),
                      ),
                      if (syncState.pendingPhotoCount > 0 && !prefs.isOfflineSimulated)
                        FilledButton(
                          onPressed: () {
                            final count = ref
                                .read(syncAndNotificationsProvider.notifier)
                                .flushPendingUploads();
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(content: Text('Synced $count queued service photo(s)')),
                            );
                          },
                          child: const Text('Sync Now'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),

          // Inbox Notifications
          Text(
            'Inbox (${syncState.unreadNotificationCount} unread)',
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
          const SizedBox(height: 8),
          if (syncState.notifications.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('No notifications yet. Job assignments & reminders appear here.'),
              ),
            )
          else
            ...syncState.notifications.map(
              (n) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(
                    n.title,
                    style: TextStyle(
                      fontWeight: n.isRead ? FontWeight.w500 : FontWeight.w700,
                    ),
                  ),
                  subtitle: Text(n.body),
                  trailing: n.isRead
                      ? const Icon(Icons.done_all, color: FieldProColors.statusCompleted, size: 18)
                      : TextButton(
                          onPressed: () => ref
                              .read(syncAndNotificationsProvider.notifier)
                              .markNotificationRead(n.id),
                          child: const Text('Read'),
                        ),
                ),
              ),
            ),
          const SizedBox(height: 16),

          // Follow-up & AMC Reminders
          Text(
            'Follow-up & AMC Reminders (${syncState.reminders.length})',
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
          const SizedBox(height: 8),
          if (syncState.reminders.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('Tap + to schedule a 6-month AC servicing or AMC renewal reminder.'),
              ),
            )
          else
            ...syncState.reminders.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(r.title, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${r.type} • ${r.message}'),
                  trailing: r.completed
                      ? const Chip(label: Text('Done'))
                      : FilledButton(
                          onPressed: () => ref
                              .read(syncAndNotificationsProvider.notifier)
                              .markReminderCompleted(r.id),
                          child: const Text('Done'),
                        ),
                ),
              ),
            ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          ref.read(syncAndNotificationsProvider.notifier).addReminder(
                type: 'amc_renewal',
                title: 'Scheduled AMC / Preventive Service Follow-Up',
                message: 'Check filter & refrigerant levels before summer peak.',
                dueAt: DateTime.now().add(const Duration(days: 7)),
              );
        },
        icon: const Icon(Icons.alarm_add),
        label: const Text('Add Reminder'),
      ),
    );
  }
}
