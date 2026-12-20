import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import '../../core/l10n/app_strings.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/theme/fieldpro_theme.dart';

class AppShellScreen extends ConsumerWidget {
  const AppShellScreen({
    super.key,
    required this.location,
    required this.child,
  });

  final String location;
  final Widget child;

  int _selectedBottomIndex(String loc, bool isOwner) {
    if (loc.startsWith('/jobs')) return 1;
    if (loc.startsWith('/customers')) return 2;
    if (isOwner && (loc.startsWith('/invoices') || loc.startsWith('/quotations'))) return 3;
    if (loc.startsWith('/settings')) return isOwner ? 4 : 3;
    return 0;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final prefs = ref.watch(appPreferencesProvider);
    final strings = AppStrings(prefs.language);
    final isOwner = prefs.isOwnerOrAdmin;
    final selectedIndex = _selectedBottomIndex(location, isOwner);

    final destinations = <NavigationDestination>[
      NavigationDestination(
        icon: const Icon(Icons.dashboard_outlined),
        selectedIcon: const Icon(Icons.dashboard),
        label: strings.dashboard,
      ),
      NavigationDestination(
        icon: const Icon(Icons.build_outlined),
        selectedIcon: const Icon(Icons.build),
        label: strings.jobs,
      ),
      NavigationDestination(
        icon: const Icon(Icons.people_outline),
        selectedIcon: const Icon(Icons.people),
        label: strings.customers,
      ),
      if (isOwner)
        NavigationDestination(
          icon: const Icon(Icons.receipt_long_outlined),
          selectedIcon: const Icon(Icons.receipt_long),
          label: strings.invoices,
        ),
      NavigationDestination(
        icon: const Icon(Icons.settings_outlined),
        selectedIcon: const Icon(Icons.settings),
        label: strings.settings,
      ),
    ];

    void onDestinationSelected(int idx) {
      if (isOwner) {
        const routes = ['/dashboard', '/jobs', '/customers', '/invoices', '/settings'];
        context.go(routes[idx]);
      } else {
        const routes = ['/dashboard', '/jobs', '/customers', '/settings'];
        context.go(routes[idx]);
      }
    }

    return Scaffold(
      appBar: AppBar(
        title: Row(
          children: [
            Container(
              width: 28,
              height: 28,
              decoration: BoxDecoration(
                color: FieldProColors.primary,
                borderRadius: BorderRadius.circular(8),
              ),
              alignment: Alignment.center,
              child: const Text(
                'F',
                style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800),
              ),
            ),
            const SizedBox(width: 10),
            const Text('FieldPro', style: TextStyle(fontWeight: FontWeight.w700)),
          ],
        ),
        actions: [
          Container(
            margin: const EdgeInsets.symmetric(vertical: 12),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
            decoration: BoxDecoration(
              color: prefs.isOfflineSimulated
                  ? const Color(0xFFFEF3C7)
                  : const Color(0xFFDCFCE7),
              borderRadius: BorderRadius.circular(20),
            ),
            child: Text(
              prefs.isOfflineSimulated ? strings.offlineLabel : strings.syncedLabel,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w700,
                color: prefs.isOfflineSimulated
                    ? FieldProColors.statusInProgress
                    : FieldProColors.statusCompleted,
              ),
            ),
          ),
          IconButton(
            tooltip: strings.notifications,
            icon: const Icon(Icons.notifications_outlined),
            onPressed: () => context.go('/notifications'),
          ),
        ],
      ),
      drawer: Drawer(
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: [
              const Padding(
                padding: EdgeInsets.all(16),
                child: Text(
                  'FieldPro Navigation',
                  style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                ),
              ),
              _DrawerItem(
                icon: Icons.dashboard_outlined,
                label: strings.dashboard,
                onTap: () => _goFromDrawer(context, '/dashboard'),
              ),
              _DrawerItem(
                icon: Icons.people_outline,
                label: strings.customers,
                onTap: () => _goFromDrawer(context, '/customers'),
              ),
              _DrawerItem(
                icon: Icons.build_outlined,
                label: strings.jobs,
                onTap: () => _goFromDrawer(context, '/jobs'),
              ),
              if (isOwner)
                _DrawerItem(
                  icon: Icons.request_quote_outlined,
                  label: strings.quotations,
                  onTap: () => _goFromDrawer(context, '/quotations'),
                ),
              if (isOwner)
                _DrawerItem(
                  icon: Icons.receipt_long_outlined,
                  label: strings.invoices,
                  onTap: () => _goFromDrawer(context, '/invoices'),
                ),
              _DrawerItem(
                icon: Icons.notifications_outlined,
                label: strings.notifications,
                onTap: () => _goFromDrawer(context, '/notifications'),
              ),
              _DrawerItem(
                icon: Icons.settings_outlined,
                label: strings.settings,
                onTap: () => _goFromDrawer(context, '/settings'),
              ),
            ],
          ),
        ),
      ),
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: selectedIndex,
        destinations: destinations,
        onDestinationSelected: onDestinationSelected,
      ),
    );
  }

  void _goFromDrawer(BuildContext context, String route) {
    Navigator.of(context).pop();
    context.go(route);
  }
}

class _DrawerItem extends StatelessWidget {
  const _DrawerItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon),
      title: Text(label),
      onTap: onTap,
    );
  }
}
