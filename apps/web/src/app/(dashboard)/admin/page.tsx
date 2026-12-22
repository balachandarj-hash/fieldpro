'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Crown,
  DollarSign,
  Flag,
  Globe2,
  LifeBuoy,
  Lock,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  TrendingUp,
  UserCog,
  Users,
} from 'lucide-react';
import {
  DEFAULT_PLAN_CONFIG,
  type AuditLog,
  type Business,
  type BusinessRole,
  type Membership,
  type MembershipStatus,
  type PlanDefinition,
  type PlanTier,
  type SubscriptionEvent,
  type SubscriptionRecord,
  type SupportStatus,
  type UserProfile,
} from '@fieldpro/shared-models';
import { formatMoney } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  DEFAULT_FEATURE_FLAGS,
  SUPER_ADMIN_EMAIL,
  broadcastSystemNoticeAdmin,
  computeLivePlatformKpis,
  isSuperAdminUser,
  respondSupportTicketAdmin,
  saveFeatureFlagsAdmin,
  savePlanConfigAdmin,
  setCompanyPlanAdmin,
  subscribeAllBusinesses,
  subscribeAllMemberships,
  subscribeAllSubscriptions,
  subscribeAllSupportTickets,
  subscribeAllUsers,
  subscribePlatformFeatureFlags,
  subscribePlatformPlansConfig,
  subscribeRecentAuditLogs,
  subscribeRecentSubscriptionEvents,
  updateCompanyStaffRoleAdmin,
  updateCompanyStatusAdmin,
  type PlatformFeatureFlags,
} from '@/lib/admin-service';
import {
  subscribeSupportMessages,
  type SupportThreadMessage,
  type SupportThreadMeta,
} from '@/lib/support-service';

type AdminTab = 'overview' | 'tenants' | 'billing' | 'support' | 'config';

export default function AdminPage() {
  const { user, userProfile, loading, signInWithGoogle } = useAuth();
  const isAdmin = isSuperAdminUser(user, userProfile);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [events, setEvents] = useState<SubscriptionEvent[]>([]);
  const [tickets, setTickets] = useState<SupportThreadMeta[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [plans, setPlans] = useState<Record<PlanTier, PlanDefinition>>(DEFAULT_PLAN_CONFIG);
  const [plansUpdatedAt, setPlansUpdatedAt] = useState<string | null>(null);
  const [flags, setFlags] = useState<PlatformFeatureFlags>(DEFAULT_FEATURE_FLAGS);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tenants tab filters & company management state
  const [tenantSearch, setTenantSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState<'ALL' | 'IN' | 'US'>('ALL');
  const [planFilter, setPlanFilter] = useState<'ALL' | 'free' | 'pro'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'active' | 'suspended'>('ALL');
  const [expandedCompanyId, setExpandedCompanyId] = useState<string | null>(null);
  const [busyCompanyId, setBusyCompanyId] = useState<string | null>(null);
  const [busyMembershipId, setBusyMembershipId] = useState<string | null>(null);

  // Billing events filter
  const [eventFilter, setEventFilter] = useState<
    'ALL' | 'payment_failed' | 'failed_processing' | 'razorpay' | 'stripe' | 'google_play'
  >('ALL');

  // Support workbench state
  const [ticketFilter, setTicketFilter] = useState<'ALL' | SupportStatus>('ALL');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportThreadMessage[]>([]);
  const [replyText, setReplyText] = useState('');
  const [nextTicketStatus, setNextTicketStatus] = useState<SupportStatus>('in_review');
  const [savingTicket, setSavingTicket] = useState(false);

  // Config editor form state
  const [inMonthlyRupees, setInMonthlyRupees] = useState('299');
  const [inAnnualRupees, setInAnnualRupees] = useState('2990');
  const [usMonthlyDollars, setUsMonthlyDollars] = useState('9.99');
  const [usAnnualDollars, setUsAnnualDollars] = useState('99.90');
  const [proTrialDays, setProTrialDays] = useState('7');
  const [freeMaxCustomers, setFreeMaxCustomers] = useState('25');
  const [freeMaxJobs, setFreeMaxJobs] = useState('30');
  const [freeMaxQuotes, setFreeMaxQuotes] = useState('10');
  const [freeMaxInvoices, setFreeMaxInvoices] = useState('10');
  const [rzpMonthlyId, setRzpMonthlyId] = useState('');
  const [rzpAnnualId, setRzpAnnualId] = useState('');
  const [stripeMonthlyId, setStripeMonthlyId] = useState('');
  const [stripeAnnualId, setStripeAnnualId] = useState('');
  const [savingPlans, setSavingPlans] = useState(false);

  // Feature flags form state
  const [flagAi, setFlagAi] = useState(true);
  const [flagReferrals, setFlagReferrals] = useState(true);
  const [flagTamil, setFlagTamil] = useState(true);
  const [maintenanceBanner, setMaintenanceBanner] = useState('');
  const [savingFlags, setSavingFlags] = useState(false);

  // System broadcast form state
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [broadcastTarget, setBroadcastTarget] = useState<'all' | 'free' | 'pro'>('all');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  // Subscribe to platform collections ONLY when verified Super Admin
  useEffect(() => {
    if (!isAdmin) return;
    const onErr = (err: Error) => {
      setBanner({ type: 'err', text: `Firestore listener notice: ${err.message}` });
    };
    const unsubs = [
      subscribeAllBusinesses(setBusinesses, onErr),
      subscribeAllUsers(setUsers, onErr),
      subscribeAllMemberships(setMemberships, onErr),
      subscribeAllSubscriptions(setSubscriptions, onErr),
      subscribeRecentSubscriptionEvents(setEvents, onErr),
      subscribeAllSupportTickets(setTickets, onErr),
      subscribeRecentAuditLogs(setAuditLogs, onErr),
      subscribePlatformPlansConfig((nextPlans, updatedAt) => {
        setPlans(nextPlans);
        setPlansUpdatedAt(updatedAt);
        setInMonthlyRupees((nextPlans.pro.pricing.IN.monthlyMinor / 100).toFixed(0));
        setInAnnualRupees((nextPlans.pro.pricing.IN.annualMinor / 100).toFixed(0));
        setUsMonthlyDollars((nextPlans.pro.pricing.US.monthlyMinor / 100).toFixed(2));
        setUsAnnualDollars((nextPlans.pro.pricing.US.annualMinor / 100).toFixed(2));
        setProTrialDays(String(nextPlans.pro.trialDays));
        setFreeMaxCustomers(String(nextPlans.free.entitlements.maxCustomers));
        setFreeMaxJobs(String(nextPlans.free.entitlements.maxMonthlyJobs));
        setFreeMaxQuotes(String(nextPlans.free.entitlements.maxMonthlyQuotations));
        setFreeMaxInvoices(String(nextPlans.free.entitlements.maxMonthlyInvoices));
        setRzpMonthlyId(nextPlans.pro.pricing.IN.razorpayMonthlyPlanId ?? '');
        setRzpAnnualId(nextPlans.pro.pricing.IN.razorpayAnnualPlanId ?? '');
        setStripeMonthlyId(nextPlans.pro.pricing.US.stripeMonthlyPriceId ?? '');
        setStripeAnnualId(nextPlans.pro.pricing.US.stripeAnnualPriceId ?? '');
      }),
      subscribePlatformFeatureFlags((nextFlags) => {
        setFlags(nextFlags);
        setFlagAi(nextFlags.aiSupportEnabled);
        setFlagReferrals(nextFlags.referralsEnabled);
        setFlagTamil(nextFlags.tamilBetaEnabled);
        setMaintenanceBanner(nextFlags.maintenanceBanner ?? '');
      }),
    ];
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  // Subscribe to messages of the selected support ticket
  useEffect(() => {
    if (!isAdmin || !selectedTicketId) {
      setTicketMessages([]);
      return;
    }
    return subscribeSupportMessages(selectedTicketId, setTicketMessages);
  }, [isAdmin, selectedTicketId]);

  const kpis = useMemo(
    () =>
      computeLivePlatformKpis({
        businesses,
        users,
        subscriptions,
        events,
        tickets,
        plans,
      }),
    [businesses, users, subscriptions, events, tickets, plans],
  );

  const subByBizId = useMemo(
    () => new Map(subscriptions.map((s) => [s.businessId, s])),
    [subscriptions],
  );

  const membershipsByBizId = useMemo(() => {
    const map = new Map<string, Membership[]>();
    for (const m of memberships) {
      const list = map.get(m.businessId) ?? [];
      list.push(m);
      map.set(m.businessId, list);
    }
    return map;
  }, [memberships]);

  const filteredBusinesses = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    return businesses.filter((b) => {
      if (countryFilter !== 'ALL' && b.country !== countryFilter) return false;
      if (planFilter !== 'ALL' && b.entitlements.planId !== planFilter) return false;
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.businessId.toLowerCase().includes(q) ||
        b.email.toLowerCase().includes(q) ||
        b.referralCode.toLowerCase().includes(q)
      );
    });
  }, [businesses, tenantSearch, countryFilter, planFilter, statusFilter]);

  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (eventFilter === 'ALL') return true;
      if (eventFilter === 'payment_failed') return e.eventType === 'payment_failed';
      if (eventFilter === 'failed_processing') return e.status === 'failed';
      return e.provider === eventFilter;
    });
  }, [events, eventFilter]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((t) => ticketFilter === 'ALL' || t.status === ticketFilter);
  }, [tickets, ticketFilter]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.conversationId === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  );

  async function handleToggleCompanyStatus(biz: Business) {
    const nextStatus = biz.status === 'suspended' ? 'active' : 'suspended';
    setBanner(null);
    setBusyCompanyId(biz.businessId);
    try {
      await updateCompanyStatusAdmin(biz.businessId, nextStatus);
      setBanner({
        type: 'ok',
        text:
          nextStatus === 'suspended'
            ? `${biz.name} has been suspended. Its team can no longer write operational records.`
            : `${biz.name} is now active again.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update company status.',
      });
    } finally {
      setBusyCompanyId(null);
    }
  }

  async function handleChangeCompanyPlan(biz: Business, nextPlan: PlanTier) {
    setBanner(null);
    setBusyCompanyId(biz.businessId);
    try {
      await setCompanyPlanAdmin({ business: biz, nextPlan, plans });
      setBanner({
        type: 'ok',
        text:
          nextPlan === 'pro'
            ? `${biz.name} upgraded to Pro — unlimited users (Admins, Normal Users & Field Technicians) unlocked.`
            : `${biz.name} switched to Free plan (1 user limit enforced).`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update company plan.',
      });
    } finally {
      setBusyCompanyId(null);
    }
  }

  async function handleAdminUpdateStaff(
    m: Membership,
    updates: { role?: Exclude<BusinessRole, 'business_owner'>; status?: MembershipStatus },
  ) {
    setBanner(null);
    setBusyMembershipId(m.membershipId);
    try {
      await updateCompanyStaffRoleAdmin(m.membershipId, updates);
      setBanner({
        type: 'ok',
        text: `Updated ${m.displayName} (${m.email}).`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update staff member.',
      });
    } finally {
      setBusyMembershipId(null);
    }
  }

  async function handleSavePlans(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSavingPlans(true);
    try {
      const inMon = Math.round(Number(inMonthlyRupees) * 100);
      const inAnn = Math.round(Number(inAnnualRupees) * 100);
      const usMon = Math.round(Number(usMonthlyDollars) * 100);
      const usAnn = Math.round(Number(usAnnualDollars) * 100);
      if (inMon <= 0 || inAnn <= 0 || usMon <= 0 || usAnn <= 0) {
        throw new Error('All Pro plan prices must be greater than zero.');
      }

      const nextFree: PlanDefinition = {
        ...plans.free,
        entitlements: {
          ...plans.free.entitlements,
          maxCustomers: Math.max(1, Number(freeMaxCustomers) || 25),
          maxMonthlyJobs: Math.max(1, Number(freeMaxJobs) || 30),
          maxMonthlyQuotations: Math.max(1, Number(freeMaxQuotes) || 10),
          maxMonthlyInvoices: Math.max(1, Number(freeMaxInvoices) || 10),
        },
      };
      const nextPro: PlanDefinition = {
        ...plans.pro,
        trialDays: Math.max(0, Math.min(60, Number(proTrialDays) || 0)),
        pricing: {
          IN: {
            ...plans.pro.pricing.IN,
            monthlyMinor: inMon,
            annualMinor: inAnn,
            razorpayMonthlyPlanId: rzpMonthlyId.trim() || undefined,
            razorpayAnnualPlanId: rzpAnnualId.trim() || undefined,
          },
          US: {
            ...plans.pro.pricing.US,
            monthlyMinor: usMon,
            annualMinor: usAnn,
            stripeMonthlyPriceId: stripeMonthlyId.trim() || undefined,
            stripeAnnualPriceId: stripeAnnualId.trim() || undefined,
          },
        },
      };

      const res = await savePlanConfigAdmin({ free: nextFree, pro: nextPro });
      setBanner({
        type: 'ok',
        text: `Runtime pricing saved to platform_config/plans (${res.mode === 'cloud_function' ? 'via Cloud Function + audit log' : 'directly via verified Super Admin Firestore rules'}).`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update pricing configuration.',
      });
    } finally {
      setSavingPlans(false);
    }
  }

  async function handleSaveFlags(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSavingFlags(true);
    try {
      const res = await saveFeatureFlagsAdmin({
        aiSupportEnabled: flagAi,
        referralsEnabled: flagReferrals,
        tamilBetaEnabled: flagTamil,
        maintenanceBanner: maintenanceBanner.trim() || null,
      });
      setBanner({
        type: 'ok',
        text: `Feature flags updated (${res.mode === 'cloud_function' ? 'Cloud Function + audit log' : 'Firestore Super Admin'}).`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update feature flags.',
      });
    } finally {
      setSavingFlags(false);
    }
  }

  async function handleTicketAction(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicket || !user) return;
    setBanner(null);
    setSavingTicket(true);
    try {
      await respondSupportTicketAdmin({
        actorUid: user.uid,
        conversationId: selectedTicket.conversationId,
        status: nextTicketStatus,
        replyMessage: replyText.trim() || undefined,
      });
      setReplyText('');
      setBanner({
        type: 'ok',
        text: `Ticket ${selectedTicket.ticketNumber ?? selectedTicket.conversationId} updated to ${nextTicketStatus}.`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update support ticket.',
      });
    } finally {
      setSavingTicket(false);
    }
  }

  async function handleBroadcast(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setSendingBroadcast(true);
    try {
      const res = await broadcastSystemNoticeAdmin({
        title: broadcastTitle,
        body: broadcastBody,
        targetPlan: broadcastTarget,
      });
      setBroadcastTitle('');
      setBroadcastBody('');
      setBanner({
        type: 'ok',
        text: `System notification delivered to ${res.deliveredCount} business owners (${res.pushedCount} FCM pushes).`,
      });
    } catch (err) {
      setBanner({
        type: 'err',
        text:
          err instanceof Error
            ? `Broadcast requires deployed Cloud Functions (adminBroadcastNotification): ${err.message}`
            : 'Broadcast failed.',
      });
    } finally {
      setSendingBroadcast(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  // Strict UI Gate (independently enforced server-side by firestore.rules & Cloud Functions)
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl py-12">
        <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Lock className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            403 · Platform Super Admin Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            The FieldPro Owner Admin Console is restricted exclusively to the verified platform
            owner account (<span className="font-mono text-xs">{SUPER_ADMIN_EMAIL}</span>) or users
            carrying a server-issued <code className="rounded bg-slate-100 px-1">super_admin</code>{' '}
            claim. All platform collections and pricing APIs are independently locked by Firestore
            Security Rules and Cloud Functions RBAC.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!user ? (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600"
              >
                Sign in with Super Admin Google Account
              </button>
            ) : (
              <div className="rounded-lg bg-slate-100 px-4 py-2 text-xs text-slate-700">
                Signed in as <strong>{user.email}</strong> (verified:{' '}
                {user.emailVerified ? 'yes' : 'no'}) — not authorized for platform administration.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              Super Admin
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                kpis.systemHealth.status === 'healthy'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              <Activity className="h-3.5 w-3.5" />
              System {kpis.systemHealth.status === 'healthy' ? 'Healthy' : 'Attention Needed'}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            Platform Owner Admin Console
          </h1>
          <p className="text-sm text-slate-600">
            Real-time SaaS KPIs, company activation &amp; plan control, multi-role staff oversight
            (Admins, Normal Users &amp; Field Technicians), escalated support, and live pricing.
          </p>
        </div>
        <div className="text-xs text-slate-500">
          DB: <span className="font-mono font-semibold text-slate-700">fieldpro-db</span> · Region:{' '}
          <span className="font-mono font-semibold text-slate-700">us-east1</span>
        </div>
      </div>

      {banner && (
        <div
          role="alert"
          className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm ${
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="ml-4 text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {(
          [
            { id: 'overview', label: 'Overview & KPIs', icon: TrendingUp },
            { id: 'tenants', label: `Companies & Staff (${businesses.length})`, icon: Building2 },
            { id: 'billing', label: `Payment Events & Audit (${events.length})`, icon: CreditCard },
            {
              id: 'support',
              label: `Support Queue (${kpis.supportMetrics.escalatedOpen + kpis.supportMetrics.inReview} open)`,
              icon: LifeBuoy,
            },
            { id: 'config', label: 'Pricing, Flags & Notices', icon: Sliders },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & KPIs */}
      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Primary SaaS KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Registered Businesses</span>
                <Building2 className="h-4 w-4 text-blue-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{kpis.totalBusinesses}</p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.activeBusinesses} active · {kpis.suspendedBusinesses} suspended
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Active Users (Verified)</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">{kpis.activeUsers}</p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.totalUsers} total accounts registered
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Free vs. Pro Plans</span>
                <CreditCard className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {kpis.proSubscriptions}{' '}
                <span className="text-base font-medium text-slate-400">
                  / {kpis.freeSubscriptions} free
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.trialingSubscriptions} trialing · {kpis.gracePeriodSubscriptions} grace period
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Monthly Recurring Revenue</span>
                <DollarSign className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-slate-900">
                {formatMoney(kpis.normalizedTotalMrrUsdMinor, 'USD')}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                IN: {formatMoney(kpis.mrrInrMinor, 'INR')} · US:{' '}
                {formatMoney(kpis.mrrUsdMinor, 'USD')}
              </p>
            </div>
          </div>

          {/* Retention, Risk & Support Strip */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Pro Retention (30d)</p>
              <p className="mt-1 text-2xl font-bold text-emerald-700">{kpis.retentionRatePct}%</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Payment Failures (30d)</p>
              <p
                className={`mt-1 text-2xl font-bold ${
                  kpis.paymentFailures30d > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {kpis.paymentFailures30d}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Cancellations (30d)</p>
              <p className="mt-1 text-2xl font-bold text-amber-700">{kpis.cancellations30d}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">Escalated Support Tickets</p>
              <p
                className={`mt-1 text-2xl font-bold ${
                  kpis.supportMetrics.criticalOpen > 0 ? 'text-red-600' : 'text-slate-900'
                }`}
              >
                {kpis.supportMetrics.escalatedOpen + kpis.supportMetrics.inReview}{' '}
                <span className="text-xs font-normal text-slate-500">
                  ({kpis.supportMetrics.criticalOpen} critical)
                </span>
              </p>
            </div>
          </div>

          {/* Revenue by Country + Acquisition Sources */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Globe2 className="h-4 w-4 text-blue-600" />
                Revenue & Adoption by Country
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    India (INR · Razorpay / Play)
                  </p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {formatMoney(kpis.revenueByCountry.IN.mrrMinor, 'INR')}
                    <span className="text-xs font-normal text-slate-500"> / mo MRR</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    30d Collected: {formatMoney(kpis.revenueByCountry.IN.collected30dMinor, 'INR')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {kpis.revenueByCountry.IN.businesses} businesses (
                    {kpis.revenueByCountry.IN.proBusinesses} Pro)
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    United States (USD · Stripe / Play)
                  </p>
                  <p className="mt-2 text-xl font-bold text-slate-900">
                    {formatMoney(kpis.revenueByCountry.US.mrrMinor, 'USD')}
                    <span className="text-xs font-normal text-slate-500"> / mo MRR</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600">
                    30d Collected: {formatMoney(kpis.revenueByCountry.US.collected30dMinor, 'USD')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {kpis.revenueByCountry.US.businesses} businesses (
                    {kpis.revenueByCountry.US.proBusinesses} Pro)
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <TrendingUp className="h-4 w-4 text-emerald-600" />
                Customer Acquisition Sources
              </div>
              <div className="mt-4 space-y-3">
                {kpis.acquisitionSources.length === 0 ? (
                  <p className="text-xs text-slate-500">No tenant acquisition records yet.</p>
                ) : (
                  kpis.acquisitionSources.map((row) => {
                    const pct =
                      kpis.totalBusinesses > 0
                        ? Math.round((row.count / kpis.totalBusinesses) * 100)
                        : 0;
                    return (
                      <div key={row.source}>
                        <div className="flex justify-between text-xs">
                          <span className="font-medium capitalize text-slate-700">
                            {row.source}
                          </span>
                          <span className="text-slate-500">
                            {row.count} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-blue-600"
                            style={{ width: `${Math.max(pct, 4)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Product Usage + System Health */}
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-slate-900">
                Aggregate Product Usage (All Tenants)
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: 'Total Customers', val: kpis.productUsage.totalCustomers },
                  { label: 'Jobs (This Month)', val: kpis.productUsage.monthlyJobs },
                  { label: 'Quotations (Month)', val: kpis.productUsage.monthlyQuotations },
                  { label: 'Invoices (Month)', val: kpis.productUsage.monthlyInvoices },
                  { label: 'Active Technicians', val: kpis.productUsage.activeTechnicians },
                  { label: 'Support Threads', val: kpis.supportMetrics.totalTickets },
                ].map((m) => (
                  <div key={m.label} className="rounded-lg bg-slate-50 p-3">
                    <p className="text-xs text-slate-500">{m.label}</p>
                    <p className="mt-1 text-lg font-bold text-slate-900">{m.val}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">System Health & Operations</h2>
                {kpis.systemHealth.status === 'healthy' ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-amber-600" />
                )}
              </div>
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Webhook Processing Error Rate (30d)</dt>
                  <dd className="font-semibold text-slate-900">
                    {kpis.systemHealth.webhookFailureRatePct}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Active Billing Grace Periods</dt>
                  <dd className="font-semibold text-slate-900">
                    {kpis.systemHealth.activeGracePeriods}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Unresolved Critical Tickets</dt>
                  <dd className="font-semibold text-slate-900">
                    {kpis.systemHealth.unresolvedCriticalTickets}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">AI Support Feature Flag</dt>
                  <dd className="font-semibold text-slate-900">
                    {flags.aiSupportEnabled ? 'Enabled' : 'Disabled'}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Runtime Pricing Last Updated</dt>
                  <dd className="font-mono text-xs text-slate-700">
                    {plansUpdatedAt ? new Date(plansUpdatedAt).toLocaleString() : 'Default launch'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: COMPANIES & STAFF CONTROL CENTER */}
      {tab === 'tenants' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={tenantSearch}
                onChange={(e) => setTenantSearch(e.target.value)}
                placeholder="Search by company name, businessId, email, or referral code..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <select
              value={countryFilter}
              onChange={(e) => setCountryFilter(e.target.value as 'ALL' | 'IN' | 'US')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All Countries</option>
              <option value="IN">India (INR)</option>
              <option value="US">United States (USD)</option>
            </select>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value as 'ALL' | 'free' | 'pro')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All Plans</option>
              <option value="free">Free (1 User)</option>
              <option value="pro">Pro (Unlimited Users)</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | 'active' | 'suspended')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="ALL">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Company</th>
                  <th className="px-4 py-3">Plan &amp; Seats</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Staff Breakdown</th>
                  <th className="px-4 py-3">Usage (Cust / Jobs)</th>
                  <th className="px-4 py-3 text-right">Company Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBusinesses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No matching companies found.
                    </td>
                  </tr>
                ) : (
                  filteredBusinesses.map((biz) => {
                    const sub = subByBizId.get(biz.businessId);
                    const bizStaff = membershipsByBizId.get(biz.businessId) ?? [];
                    const activeStaff = bizStaff.filter((m) => m.status !== 'revoked');
                    const adminCount = activeStaff.filter(
                      (m) => m.role === 'business_owner' || m.role === 'business_admin',
                    ).length;
                    const normalUserCount = activeStaff.filter((m) => m.role === 'staff').length;
                    const techCount = activeStaff.filter((m) => m.role === 'technician').length;
                    const isExpanded = expandedCompanyId === biz.businessId;
                    const isBusy = busyCompanyId === biz.businessId;
                    const isPro = biz.entitlements.planId === 'pro';

                    return (
                      <React.Fragment key={biz.businessId}>
                        <tr className={biz.status === 'suspended' ? 'bg-red-50/40' : 'hover:bg-slate-50'}>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{biz.name}</div>
                            <div className="text-xs text-slate-500">
                              {biz.email} · <span className="font-medium">{biz.country}</span> ({biz.currency})
                            </div>
                            <div className="font-mono text-[11px] text-slate-400">
                              {biz.businessId} · {biz.category.replace(/_/g, ' ')}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isPro
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {isPro && <Crown className="h-3 w-3" />}
                              {isPro ? 'PRO · Unlimited Users' : 'FREE · 1 User Max'}
                            </span>
                            <div className="mt-1 text-xs text-slate-500">
                              {sub?.provider && sub.provider !== 'none'
                                ? `${sub.provider} · ${sub.billingInterval}`
                                : 'Admin / self-serve'}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                                biz.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {biz.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            <div className="font-semibold text-slate-900">
                              {activeStaff.length} active user{activeStaff.length === 1 ? '' : 's'}
                            </div>
                            <div className="text-slate-500">
                              {adminCount} Admin{adminCount === 1 ? '' : 's'} · {normalUserCount} Normal ·{' '}
                              {techCount} Tech{techCount === 1 ? '' : 's'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-700">
                            {biz.usage?.totalCustomers ?? 0} / {biz.usage?.monthlyJobs ?? 0}
                            <div className="text-[11px] text-slate-400">
                              {sub?.currentPeriodEnd
                                ? `Renews ${new Date(sub.currentPeriodEnd).toLocaleDateString()}`
                                : 'No expiry'}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {isPro ? (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeCompanyPlan(biz, 'free')}
                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                >
                                  Set Free (1 User)
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleChangeCompanyPlan(biz, 'pro')}
                                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                                >
                                  <Crown className="h-3.5 w-3.5" />
                                  Upgrade Pro
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleCompanyStatus(biz)}
                                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-50 ${
                                  biz.status === 'suspended'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                    : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                }`}
                              >
                                {biz.status === 'suspended' ? (
                                  <>
                                    <PlayCircle className="h-3.5 w-3.5" />
                                    Activate
                                  </>
                                ) : (
                                  <>
                                    <PauseCircle className="h-3.5 w-3.5" />
                                    Suspend
                                  </>
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCompanyId(isExpanded ? null : biz.businessId)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100"
                              >
                                <UserCog className="h-3.5 w-3.5" />
                                Staff ({bizStaff.length})
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={6} className="px-5 py-4">
                              <div className="rounded-xl border border-slate-200 bg-white p-4">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                                      Staff &amp; Role Control — {biz.name}
                                    </h3>
                                    <p className="text-xs text-slate-500">
                                      {isPro
                                        ? 'Pro plan active: this company can add unlimited Admins, Normal Users, and Field Technicians.'
                                        : 'Free plan active: strictly 1 user (Business Owner). Upgrade to Pro to allow multi-user staff.'}
                                    </p>
                                  </div>
                                  <span className="font-mono text-xs text-slate-400">
                                    Owner UID: {biz.ownerUid}
                                  </span>
                                </div>

                                {bizStaff.length === 0 ? (
                                  <p className="text-xs text-slate-500">
                                    No staff memberships recorded yet for this company.
                                  </p>
                                ) : (
                                  <div className="divide-y divide-slate-100">
                                    {bizStaff.map((m) => {
                                      const isOwnerRow = m.role === 'business_owner';
                                      const staffBusy = busyMembershipId === m.membershipId;
                                      return (
                                        <div
                                          key={m.membershipId}
                                          className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                                        >
                                          <div>
                                            <div className="text-sm font-semibold text-slate-900">
                                              {m.displayName}
                                            </div>
                                            <div className="text-xs text-slate-500">
                                              {m.email} ·{' '}
                                              <span
                                                className={`font-semibold uppercase ${
                                                  m.status === 'active'
                                                    ? 'text-emerald-700'
                                                    : m.status === 'invited'
                                                      ? 'text-amber-700'
                                                      : 'text-slate-500'
                                                }`}
                                              >
                                                {m.status}
                                              </span>
                                            </div>
                                          </div>
                                          <div className="flex flex-wrap items-center gap-2">
                                            {isOwnerRow ? (
                                              <span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
                                                Business Owner
                                              </span>
                                            ) : (
                                              <>
                                                <select
                                                  disabled={staffBusy}
                                                  value={m.role}
                                                  onChange={(e) =>
                                                    handleAdminUpdateStaff(m, {
                                                      role: e.target.value as Exclude<
                                                        BusinessRole,
                                                        'business_owner'
                                                      >,
                                                    })
                                                  }
                                                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
                                                >
                                                  <option value="business_admin">
                                                    Company Admin
                                                  </option>
                                                  <option value="staff">Normal User</option>
                                                  <option value="technician">
                                                    Field Technician
                                                  </option>
                                                </select>
                                                <button
                                                  type="button"
                                                  disabled={staffBusy}
                                                  onClick={() =>
                                                    handleAdminUpdateStaff(m, {
                                                      status:
                                                        m.status === 'revoked'
                                                          ? 'active'
                                                          : 'revoked',
                                                    })
                                                  }
                                                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium disabled:opacity-50 ${
                                                    m.status === 'revoked'
                                                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                                      : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                                  }`}
                                                >
                                                  {m.status === 'revoked' ? 'Restore' : 'Revoke'}
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT EVENTS & AUDIT LOGS */}
      {tab === 'billing' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                Payment & Subscription Webhook History
              </h2>
              <select
                value={eventFilter}
                onChange={(e) =>
                  setEventFilter(
                    e.target.value as
                      | 'ALL'
                      | 'payment_failed'
                      | 'failed_processing'
                      | 'razorpay'
                      | 'stripe'
                      | 'google_play',
                  )
                }
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              >
                <option value="ALL">All Events</option>
                <option value="payment_failed">Payment Failures Only</option>
                <option value="failed_processing">Processing Errors</option>
                <option value="razorpay">Razorpay (India)</option>
                <option value="stripe">Stripe (US)</option>
                <option value="google_play">Google Play (Android)</option>
              </select>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Processed At</th>
                    <th className="px-3 py-2">Business ID</th>
                    <th className="px-3 py-2">Provider</th>
                    <th className="px-3 py-2">Event Type</th>
                    <th className="px-3 py-2">Amount</th>
                    <th className="px-3 py-2">Verified / Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEvents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-6 text-center text-slate-500">
                        No subscription events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    filteredEvents.map((ev) => (
                      <tr key={ev.eventId}>
                        <td className="px-3 py-2 font-mono text-slate-500">
                          {new Date(ev.processedAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700">{ev.businessId}</td>
                        <td className="px-3 py-2 uppercase">{ev.provider}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{ev.eventType}</td>
                        <td className="px-3 py-2">
                          {ev.amountMinor > 0 ? formatMoney(ev.amountMinor, ev.currency) : '—'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              ev.status === 'failed' || ev.eventType === 'payment_failed'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ev.signatureVerified ? 'sig✓' : 'sig✗'} · {ev.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Immutable Security & Admin Audit Logs
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Timestamp</th>
                    <th className="px-3 py-2">Action</th>
                    <th className="px-3 py-2">Actor</th>
                    <th className="px-3 py-2">Resource</th>
                    <th className="px-3 py-2">Business</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                        No audit log entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.logId}>
                        <td className="px-3 py-2 font-mono text-slate-500">
                          {new Date(log.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-mono font-semibold text-slate-900">
                          {log.action}
                        </td>
                        <td className="px-3 py-2">
                          {log.actorRole} ({log.actorUid.slice(0, 8)}…)
                        </td>
                        <td className="px-3 py-2 font-mono">
                          {log.resourceType}/{log.resourceId}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-500">
                          {log.businessId ?? 'platform'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SUPPORT TICKET WORKBENCH */}
      {tab === 'support' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
              <span className="text-sm font-semibold text-slate-900">Support Tickets</span>
              <select
                value={ticketFilter}
                onChange={(e) => setTicketFilter(e.target.value as 'ALL' | SupportStatus)}
                className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs"
              >
                <option value="ALL">All Statuses</option>
                <option value="escalated_open">Escalated Open</option>
                <option value="in_review">In Review</option>
                <option value="ai_active">AI Active</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            <div className="max-h-[540px] space-y-2 overflow-y-auto">
              {filteredTickets.length === 0 ? (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                  No support tickets match this filter.
                </div>
              ) : (
                filteredTickets.map((t) => {
                  const selected = t.conversationId === selectedTicketId;
                  return (
                    <button
                      key={t.conversationId}
                      type="button"
                      onClick={() => {
                        setSelectedTicketId(t.conversationId);
                        setNextTicketStatus(t.status === 'escalated_open' ? 'in_review' : t.status);
                      }}
                      className={`w-full rounded-xl border p-4 text-left transition-colors ${
                        selected
                          ? 'border-blue-600 bg-blue-50/50'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-blue-700">
                          {t.ticketNumber ?? t.conversationId.slice(0, 12)}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            t.priority === 'critical'
                              ? 'bg-red-100 text-red-800'
                              : t.priority === 'high'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {t.priority} · {t.status}
                        </span>
                      </div>
                      <p className="mt-1 font-semibold text-slate-900">{t.subject}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {t.category} · Biz: <span className="font-mono">{t.businessId}</span>
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            {!selectedTicket ? (
              <div className="flex h-full min-h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <ShieldAlert className="h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Select a support ticket to inspect conversation messages and respond.
                </p>
              </div>
            ) : (
              <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
                <div className="border-b border-slate-200 pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900">{selectedTicket.subject}</h3>
                    <span className="font-mono text-xs text-slate-500">
                      {selectedTicket.ticketNumber ?? selectedTicket.conversationId}
                    </span>
                  </div>
                  {selectedTicket.escalatedReason && (
                    <p className="mt-1 text-xs text-amber-700">
                      Escalation Reason: {selectedTicket.escalatedReason}
                    </p>
                  )}
                </div>

                <div className="my-4 max-h-80 space-y-3 overflow-y-auto pr-1">
                  {ticketMessages.length === 0 ? (
                    <p className="text-xs text-slate-500">No messages in thread yet.</p>
                  ) : (
                    ticketMessages.map((m) => (
                      <div
                        key={m.messageId}
                        className={`rounded-xl p-3 text-sm ${
                          m.sender === 'support_agent'
                            ? 'bg-emerald-50 text-emerald-950'
                            : m.sender === 'ai_assistant'
                              ? 'bg-blue-50 text-blue-950'
                              : 'bg-slate-100 text-slate-900'
                        }`}
                      >
                        <div className="mb-1 flex justify-between text-[11px] font-semibold uppercase text-slate-500">
                          <span>{m.sender.replace('_', ' ')}</span>
                          <span>{new Date(m.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleTicketAction} className="space-y-3 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="text-xs font-semibold text-slate-600">
                      Update Status:
                      <select
                        value={nextTicketStatus}
                        onChange={(e) => setNextTicketStatus(e.target.value as SupportStatus)}
                        className="ml-2 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                      >
                        <option value="escalated_open">escalated_open</option>
                        <option value="in_review">in_review</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                    </label>
                  </div>
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a human support agent response (optional when only changing status)..."
                    className="w-full rounded-lg border border-slate-300 p-2.5 text-sm focus:border-blue-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingTicket}
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    {savingTicket ? 'Saving...' : 'Update Ticket & Send Reply'}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: PRICING, FEATURE FLAGS & SYSTEM NOTICES */}
      {tab === 'config' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Runtime Pricing Config */}
          <form
            onSubmit={handleSavePlans}
            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
          >
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-blue-600" />
              <h2 className="text-base font-bold text-slate-900">
                Dynamic Plan Pricing (Zero-Deploy)
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              Updates <code className="rounded bg-slate-100 px-1">platform_config/plans</code> live
              across Web, Android, and checkout sessions without modifying application code.
            </p>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                India Pro Monthly (₹)
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={inMonthlyRupees}
                  onChange={(e) => setInMonthlyRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                India Pro Annual (₹)
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={inAnnualRupees}
                  onChange={(e) => setInAnnualRupees(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                US Pro Monthly ($)
                <input
                  type="number"
                  min="0.50"
                  step="0.01"
                  value={usMonthlyDollars}
                  onChange={(e) => setUsMonthlyDollars(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                US Pro Annual ($)
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={usAnnualDollars}
                  onChange={(e) => setUsAnnualDollars(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-slate-700">
                Pro Trial Days
                <input
                  type="number"
                  min="0"
                  max="60"
                  value={proTrialDays}
                  onChange={(e) => setProTrialDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Free Max Customers
                <input
                  type="number"
                  min="1"
                  value={freeMaxCustomers}
                  onChange={(e) => setFreeMaxCustomers(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Free Max Jobs/mo
                <input
                  type="number"
                  min="1"
                  value={freeMaxJobs}
                  onChange={(e) => setFreeMaxJobs(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Free Max Quotes/mo
                <input
                  type="number"
                  min="1"
                  value={freeMaxQuotes}
                  onChange={(e) => setFreeMaxQuotes(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Free Max Invoices/mo
                <input
                  type="number"
                  min="1"
                  value={freeMaxInvoices}
                  onChange={(e) => setFreeMaxInvoices(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700">
                Razorpay Monthly Plan ID
                <input
                  type="text"
                  value={rzpMonthlyId}
                  onChange={(e) => setRzpMonthlyId(e.target.value)}
                  placeholder="plan_..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Razorpay Annual Plan ID
                <input
                  type="text"
                  value={rzpAnnualId}
                  onChange={(e) => setRzpAnnualId(e.target.value)}
                  placeholder="plan_..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Stripe Monthly Price ID
                <input
                  type="text"
                  value={stripeMonthlyId}
                  onChange={(e) => setStripeMonthlyId(e.target.value)}
                  placeholder="price_..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700">
                Stripe Annual Price ID
                <input
                  type="text"
                  value={stripeAnnualId}
                  onChange={(e) => setStripeAnnualId(e.target.value)}
                  placeholder="price_..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={savingPlans}
              className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-50"
            >
              {savingPlans ? 'Saving Pricing...' : 'Save Runtime Plan Configuration'}
            </button>
          </form>

          {/* Feature Flags & System Broadcast */}
          <div className="space-y-6">
            <form
              onSubmit={handleSaveFlags}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <Flag className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">Feature Configuration</h2>
              </div>
              <div className="space-y-3 text-sm">
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">Gemini AI Support Assistant</span>
                  <input
                    type="checkbox"
                    checked={flagAi}
                    onChange={(e) => setFlagAi(e.target.checked)}
                    className="h-4 w-4 accent-blue-700"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">Referral Program & Tracking</span>
                  <input
                    type="checkbox"
                    checked={flagReferrals}
                    onChange={(e) => setFlagReferrals(e.target.checked)}
                    className="h-4 w-4 accent-blue-700"
                  />
                </label>
                <label className="flex items-center justify-between">
                  <span className="text-slate-700">Tamil (தமிழ்) Beta Localization</span>
                  <input
                    type="checkbox"
                    checked={flagTamil}
                    onChange={(e) => setFlagTamil(e.target.checked)}
                    className="h-4 w-4 accent-blue-700"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-700">
                  Global Maintenance / Announcement Banner (max 240 chars)
                  <input
                    type="text"
                    maxLength={240}
                    value={maintenanceBanner}
                    onChange={(e) => setMaintenanceBanner(e.target.value)}
                    placeholder="Leave empty to hide banner..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={savingFlags}
                className="w-full rounded-lg bg-slate-900 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingFlags ? 'Updating Flags...' : 'Save Feature Flags'}
              </button>
            </form>

            <form
              onSubmit={handleBroadcast}
              className="space-y-4 rounded-xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-amber-600" />
                <h2 className="text-base font-bold text-slate-900">
                  Broadcast System Notification
                </h2>
              </div>
              <div className="space-y-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Target Audience
                  <select
                    value={broadcastTarget}
                    onChange={(e) =>
                      setBroadcastTarget(e.target.value as 'all' | 'free' | 'pro')
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="all">All Active Business Owners</option>
                    <option value="free">Free Plan Owners Only</option>
                    <option value="pro">Pro Plan Owners Only</option>
                  </select>
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  placeholder="Notification title..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <textarea
                  rows={3}
                  required
                  maxLength={500}
                  value={broadcastBody}
                  onChange={(e) => setBroadcastBody(e.target.value)}
                  placeholder="Message delivered to in-app notifications & Android FCM push..."
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={sendingBroadcast}
                className="w-full rounded-lg bg-amber-600 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {sendingBroadcast ? 'Sending Broadcast...' : 'Send System Notification'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
