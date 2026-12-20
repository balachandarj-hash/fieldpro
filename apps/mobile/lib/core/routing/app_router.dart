import 'package:go_router/go_router.dart';
import '../../features/auth/auth_and_onboarding_screens.dart';
import '../../features/fsm/fsm_screens.dart';
import '../../features/sections/section_screens.dart';
import '../../features/shell/app_shell_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/dashboard',
  routes: [
    GoRoute(
      path: '/login',
      builder: (context, state) => const LoginScreen(),
    ),
    GoRoute(
      path: '/onboarding',
      builder: (context, state) => const OnboardingWizardScreen(),
    ),
    ShellRoute(
      builder: (context, state, child) => AppShellScreen(
        location: state.uri.toString(),
        child: child,
      ),
      routes: [
        GoRoute(
          path: '/dashboard',
          builder: (context, state) => const DashboardScreen(),
        ),
        GoRoute(
          path: '/customers',
          builder: (context, state) => const CustomersScreen(),
        ),
        GoRoute(
          path: '/jobs',
          builder: (context, state) => const JobsScreen(),
        ),
        GoRoute(
          path: '/quotations',
          builder: (context, state) => const QuotationsScreen(),
        ),
        GoRoute(
          path: '/invoices',
          builder: (context, state) => const InvoicesScreen(),
        ),
        GoRoute(
          path: '/notifications',
          builder: (context, state) => const ModuleInfoScreen(
            title: 'Notifications',
            collection: 'notifications/{notificationId}',
            phaseTarget: 'Phase 5',
            bullets: [
              'Native Android FCM push channels for job assignments & reminders',
              'AMC follow-up reminders and overdue invoice alerts',
              'Subscription renewal and billing notifications',
            ],
          ),
        ),
        GoRoute(
          path: '/settings',
          builder: (context, state) => const SettingsScreen(),
        ),
      ],
    ),
  ],
);
