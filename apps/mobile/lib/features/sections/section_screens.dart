import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/models/domain_models.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/rules/business_rules.dart';
import '../../core/theme/fieldpro_theme.dart';
import '../fsm/fsm_state.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final prefs = ref.watch(appPreferencesProvider);
    final fsm = ref.watch(fsmWorkspaceProvider);
    final strings = AppStrings(prefs.language);

    final liveUsage = BusinessUsage(
      periodKey: '2026-12',
      totalCustomers: fsm.customers.length,
      monthlyJobs: fsm.jobs.length,
      monthlyQuotations: fsm.quotations.length,
      monthlyInvoices: fsm.invoices.length,
      activeTechnicians: 1,
    );

    final customerQuota = evaluateQuota(
      resource: QuotaResource.customers,
      entitlements: BusinessEntitlements.defaultFree,
      usage: liveUsage,
    );
    final jobQuota = evaluateQuota(
      resource: QuotaResource.monthlyJobs,
      entitlements: BusinessEntitlements.defaultFree,
      usage: liveUsage,
    );

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          strings.dashboard,
          style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w700,
                color: FieldProColors.navy,
              ),
        ),
        const SizedBox(height: 4),
        Text(
          prefs.isOwnerOrAdmin
              ? 'Business Owner View • Shared Firestore Cloud Sync'
              : 'Technician View • Scoped to Assigned Jobs Only',
          style: const TextStyle(color: FieldProColors.muted, fontSize: 13),
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _QuotaCard(
                label: 'Customers',
                current: customerQuota.current,
                limit: customerQuota.limit,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _QuotaCard(
                label: 'Monthly Jobs',
                current: jobQuota.current,
                limit: jobQuota.limit,
              ),
            ),
          ],
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Android Offline-First Foundation Ready',
                  style: TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                ),
                const SizedBox(height: 8),
                Text(
                  prefs.isOwnerOrAdmin
                      ? 'Phase 3 connects Firebase Auth & multi-tenant onboarding. Phase 4 & 5 wire real-time Firestore jobs, before/after photo upload queues, PDF sharing, and FCM notifications.'
                      : 'Technicians only access assigned service jobs, checklists, and before/after photo uploads—never business financials or billing.',
                  style: const TextStyle(color: FieldProColors.muted, height: 1.4),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _QuotaCard extends StatelessWidget {
  const _QuotaCard({
    required this.label,
    required this.current,
    required this.limit,
  });

  final String label;
  final int current;
  final int limit;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label.toUpperCase(),
              style: const TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: FieldProColors.muted,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '$current / $limit',
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w700,
                color: FieldProColors.navy,
              ),
            ),
            const SizedBox(height: 8),
            LinearProgressIndicator(
              value: limit > 0 ? current / limit : 0,
              backgroundColor: FieldProColors.border,
              color: FieldProColors.primary,
            ),
          ],
        ),
      ),
    );
  }
}

class ModuleInfoScreen extends StatelessWidget {
  const ModuleInfoScreen({
    super.key,
    required this.title,
    required this.collection,
    required this.phaseTarget,
    required this.bullets,
  });

  final String title;
  final String collection;
  final String phaseTarget;
  final List<String> bullets;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          title,
          style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w700,
                color: FieldProColors.navy,
              ),
        ),
        const SizedBox(height: 4),
        Text(
          'Firestore: $collection • Live sync wired in $phaseTarget',
          style: const TextStyle(color: FieldProColors.muted, fontSize: 13),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: bullets
                  .map(
                    (b) => Padding(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Icon(
                            Icons.check_circle_outline,
                            size: 18,
                            color: FieldProColors.primary,
                          ),
                          const SizedBox(width: 10),
                          Expanded(child: Text(b)),
                        ],
                      ),
                    ),
                  )
                  .toList(),
            ),
          ),
        ),
      ],
    );
  }
}

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final prefs = ref.watch(appPreferencesProvider);
    final notifier = ref.read(appPreferencesProvider.notifier);
    final proMonthly = prefs.country == CountryCode.inCountry ? 29900 : 999;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Text(
          AppStrings(prefs.language).settings,
          style: Theme.of(context).textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w700,
                color: FieldProColors.navy,
              ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Column(
            children: [
              ListTile(
                title: const Text('Country & Currency'),
                subtitle: Text(
                  prefs.country == CountryCode.inCountry
                      ? 'India (INR ₹ • Pro ${formatMoney(proMonthly, CurrencyCode.inr)}/mo)'
                      : 'United States (USD \$ • Pro ${formatMoney(proMonthly, CurrencyCode.usd)}/mo)',
                ),
                trailing: SegmentedButton<CountryCode>(
                  segments: const [
                    ButtonSegment(value: CountryCode.inCountry, label: Text('IN')),
                    ButtonSegment(value: CountryCode.us, label: Text('US')),
                  ],
                  selected: {prefs.country},
                  onSelectionChanged: (set) => notifier.setCountry(set.first),
                ),
              ),
              const Divider(height: 1),
              ListTile(
                title: const Text('Language'),
                subtitle: Text(prefs.language == AppLanguage.en ? 'English' : 'தமிழ் (Tamil)'),
                trailing: SegmentedButton<AppLanguage>(
                  segments: const [
                    ButtonSegment(value: AppLanguage.en, label: Text('EN')),
                    ButtonSegment(value: AppLanguage.ta, label: Text('தமிழ்')),
                  ],
                  selected: {prefs.language},
                  onSelectionChanged: (set) => notifier.setLanguage(set.first),
                ),
              ),
              const Divider(height: 1),
              ListTile(
                title: const Text('Role Navigation Preview'),
                subtitle: Text(
                  prefs.isOwnerOrAdmin
                      ? 'Business Owner (All 7 sections)'
                      : 'Technician (Assigned jobs & field scope)',
                ),
                trailing: Switch(
                  value: prefs.role == BusinessRole.technician,
                  onChanged: (isTech) => notifier.setRole(
                    isTech ? BusinessRole.technician : BusinessRole.businessOwner,
                  ),
                ),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.login),
                title: const Text('Account Sign In'),
                subtitle: const Text('Firebase Auth (Google & Email)'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.go('/login'),
              ),
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.rocket_launch_outlined),
                title: const Text('Business Onboarding Wizard'),
                subtitle: const Text('Configure trade, country, currency & services'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.go('/onboarding'),
              ),
              if (prefs.isOwnerOrAdmin) ...[
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.workspace_premium_outlined),
                  title: const Text('Subscription & Plan'),
                  subtitle: const Text('Manage Free / Pro via Google Play Billing'),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => context.go('/subscription'),
                ),
              ],
              const Divider(height: 1),
              ListTile(
                leading: const Icon(Icons.support_agent_outlined),
                title: const Text('Help & AI Support'),
                subtitle: const Text('Verified guides & support tickets'),
                trailing: const Icon(Icons.chevron_right),
                onTap: () => context.go('/support'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
