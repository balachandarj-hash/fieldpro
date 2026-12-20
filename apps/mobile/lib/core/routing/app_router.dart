import 'package:go_router/go_router.dart';
import '../../features/auth/auth_and_onboarding_screens.dart';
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
          builder: (context, state) => const ModuleInfoScreen(
            title: 'Customers',
            collection: 'customers/{customerId}',
            phaseTarget: 'Phase 4',
            bullets: [
              'Offline-cached customer list with instant phone & address lookup',
              'HVAC equipment profiles (tonnage, model, serial number)',
              'Direct tap-to-call and navigation to customer site',
            ],
          ),
        ),
        GoRoute(
          path: '/jobs',
          builder: (context, state) => const ModuleInfoScreen(
            title: 'Service Jobs',
            collection: 'jobs/{jobId}',
            phaseTarget: 'Phase 4 & 5',
            bullets: [
              'Status stepper: Scheduled → En Route → In Progress → Completed',
              'Service checklists and compressed Before/After photo uploads',
              'Offline background sync queue for basements & low-signal areas',
            ],
          ),
        ),
        GoRoute(
          path: '/quotations',
          builder: (context, state) => const ModuleInfoScreen(
            title: 'Quotations',
            collection: 'quotations/{quotationId}',
            phaseTarget: 'Phase 4',
            bullets: [
              'Generate GST (INR) or Sales Tax (USD) quotations on site',
              'Local PDF preview & instant WhatsApp/Email sharing',
              'One-tap conversion from approved quotation to invoice',
            ],
          ),
        ),
        GoRoute(
          path: '/invoices',
          builder: (context, state) => const ModuleInfoScreen(
            title: 'Invoices & Payments',
            collection: 'invoices/{invoiceId} & payments/{paymentId}',
            phaseTarget: 'Phase 4',
            bullets: [
              'Generate branded PDF invoices (custom logo on Pro)',
              'Record Cash, UPI, Card, Bank, or Check payments on site',
              'Automatic overdue status tracking and balance updates',
            ],
          ),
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
