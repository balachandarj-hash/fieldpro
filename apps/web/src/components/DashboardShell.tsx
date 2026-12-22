'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Bell,
  CreditCard,
  FileSpreadsheet,
  FileText,
  HardHat,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '@/lib/auth';
import { subscribeNotifications } from '@/lib/fsm-service';
import { isSuperAdminUser, subscribePlatformFeatureFlags } from '@/lib/admin-service';

const PRIMARY_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/jobs', label: 'Service Jobs', icon: Wrench },
  { href: '/technicians', label: 'Team & Staff', icon: HardHat },
  { href: '/quotations', label: 'Quotations', icon: FileSpreadsheet },
  { href: '/invoices', label: 'Invoices', icon: FileText },
  { href: '/payments', label: 'Payments', icon: Receipt },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
];

const SECONDARY_NAV = [
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/subscription', label: 'Subscription', icon: CreditCard },
  { href: '/settings', label: 'Business Settings', icon: Settings },
  { href: '/support', label: 'Help & Support', icon: HelpCircle },
  { href: '/admin', label: 'Super Admin', icon: ShieldCheck, superAdminOnly: true },
];

const MOBILE_BOTTOM_NAV = [
  { href: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { href: '/jobs', label: 'Jobs', icon: Wrench },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/invoices', label: 'Invoices', icon: FileText },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [maintenanceBanner, setMaintenanceBanner] = useState<string | null>(null);
  const { user, userProfile, activeBusiness, membership, signInWithGoogle, signOutUser } = useAuth();

  const isSuperAdmin = isSuperAdminUser(user, userProfile);
  const visibleSecondaryNav = SECONDARY_NAV.filter((item) => !item.superAdminOnly || isSuperAdmin);

  useEffect(() => {
    if (!user || !activeBusiness) {
      setUnreadCount(0);
      return;
    }
    return subscribeNotifications(activeBusiness.businessId, user.uid, (list) => {
      setUnreadCount(list.filter((n) => !n.isRead).length);
    });
  }, [activeBusiness, user]);

  useEffect(() => {
    if (!user) {
      setMaintenanceBanner(null);
      return;
    }
    return subscribePlatformFeatureFlags((flags) => {
      setMaintenanceBanner(flags.maintenanceBanner);
    });
  }, [user]);

  const planLabel = activeBusiness?.entitlements.planId === 'pro' ? 'Pro Plan' : 'Free Plan';

  const renderLinks = (items: typeof PRIMARY_NAV, onClick?: () => void) =>
    items.map((item) => {
      const Icon = item.icon;
      const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onClick}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
            active
              ? 'bg-blue-700 text-white shadow-xs'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span>{item.label}</span>
        </Link>
      );
    });

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 flex-col bg-slate-950 text-slate-200 lg:flex">
        <div className="flex h-16 items-center border-b border-slate-800 px-5">
          <Link href="/dashboard" aria-label="FieldPro Dashboard">
            <BrandLogo dark />
          </Link>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Sidebar navigation">
          {renderLinks(PRIMARY_NAV)}
          <div className="my-4 border-t border-slate-800" />
          {renderLinks(visibleSecondaryNav)}
        </nav>
        <div className="border-t border-slate-800 p-4">
          <div className="rounded-xl bg-slate-900 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{planLabel}</span>
              <span className="text-slate-400">
                {activeBusiness ? `${activeBusiness.country} · ${activeBusiness.currency}` : 'Guest'}
              </span>
            </div>
            <p className="mt-1 truncate text-xs text-slate-400">
              {activeBusiness ? activeBusiness.name : 'Sign in to sync your business'}
            </p>
            <Link
              href="/subscription"
              className="mt-2.5 block rounded-lg bg-blue-700 py-1.5 text-center text-xs font-semibold text-white hover:bg-blue-600"
            >
              Manage Plan
            </Link>
          </div>
        </div>
      </aside>

      {/* Mobile / Tablet Slide-over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex w-72 flex-col bg-slate-950 text-slate-200 shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
              <BrandLogo dark />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
              {renderLinks(PRIMARY_NAV, () => setDrawerOpen(false))}
              <div className="my-4 border-t border-slate-800" />
              {renderLinks(visibleSecondaryNav, () => setDrawerOpen(false))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {maintenanceBanner && (
          <div
            role="status"
            className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-medium text-amber-900"
          >
            {maintenanceBanner}
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              id="dashboard-drawer-toggle"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {activeBusiness?.name ?? 'FieldPro Workspace'}
              </p>
              <p className="text-xs text-slate-500">
                {user
                  ? `${user.email} · ${membership?.role?.replace('_', ' ') ?? 'Setup pending'}`
                  : 'Not signed in'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                {!activeBusiness && (
                  <Link
                    href="/onboarding"
                    className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    Complete Onboarding
                  </Link>
                )}
                <Link
                  href="/notifications"
                  className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                  aria-label="Notifications and Reminders"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                id="dashboard-google-signin"
                onClick={() => void signInWithGoogle()}
                className="rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-8">{children}</main>

        {/* Mobile Sticky Bottom Navigation */}
        <nav
          className="fixed right-0 bottom-0 left-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white lg:hidden"
          aria-label="Mobile quick navigation"
        >
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium ${
                  active ? 'text-blue-700' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
