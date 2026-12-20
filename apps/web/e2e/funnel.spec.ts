/**
 * FieldPro Web E2E Purchase Funnel & Security Guard Spec (Playwright)
 *
 * Run against Staging or local build:
 *   BASE_URL=https://<staging-url> npx playwright test apps/web/e2e/funnel.spec.ts
 *
 * Uses synthetic test data only — never real customer PII.
 */
export interface E2EScenario {
  id: string;
  title: string;
  route: string;
  expectedAssertions: string[];
}

export const FIELDPRO_E2E_SCENARIOS: E2EScenario[] = [
  {
    id: 'E2E-01',
    title: 'Landing page value proposition & primary acquisition CTA',
    route: '/',
    expectedAssertions: [
      'Renders FieldPro headline and "Start Free" CTA linking to /register',
      'Displays India (INR) and US (USD) market positioning cleanly on mobile & desktop',
    ],
  },
  {
    id: 'E2E-02',
    title: 'Pricing page regional toggle (India ₹299/mo vs. USA $9.99/mo)',
    route: '/pricing',
    expectedAssertions: [
      'Free tier shows 25 customers, 30 jobs/mo, 10 quotations/mo, 10 invoices/mo',
      'Switching region between IN and US updates Pro monthly/annual currency accurately',
    ],
  },
  {
    id: 'E2E-03',
    title: 'Registration, Login & Password Recovery flows',
    route: '/register',
    expectedAssertions: [
      'Supports Google Sign-In and Email/Password registration without hardcoded secrets',
      'Enforces email verification before workspace onboarding completes',
    ],
  },
  {
    id: 'E2E-04',
    title: 'Automated 5-minute Business Onboarding & Free workspace creation',
    route: '/onboarding',
    expectedAssertions: [
      'Auto-configures currency (INR/USD), GST/Sales Tax defaults, and default HVAC categories',
      'Redirects to /dashboard on completion with Free entitlements active',
    ],
  },
  {
    id: 'E2E-05',
    title: 'Freemium quota banner & compliant Razorpay/Stripe upgrade funnel',
    route: '/subscription',
    expectedAssertions: [
      'Displays runtime plan pricing loaded from platform_config/plans',
      'Routes India tenants to Razorpay checkout and US tenants to Stripe Checkout',
      'Never mutates Pro entitlements client-side without verified server webhook',
    ],
  },
  {
    id: 'E2E-06',
    title: 'Super Admin Console 403 security gate for non-admin users',
    route: '/admin',
    expectedAssertions: [
      'Unauthenticated and non-admin tenant users receive 403 Super Admin Required screen',
      'Zero tenant KPIs or businesses are rendered to non-admin principals',
    ],
  },
  {
    id: 'E2E-07',
    title: 'Settings JSON Data Export & Workspace Deletion Request (DPDP/CCPA)',
    route: '/settings',
    expectedAssertions: [
      'Business Owner can download a tenant-scoped JSON backup bundle',
      'Workspace deletion requires explicit confirmation phrase and writes an audit log',
    ],
  },
];
