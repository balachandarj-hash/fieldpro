'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth';

export function WorkspaceGate({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const { user, activeBusiness, loading, signInWithGoogle } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Connecting to live Firestore workspace...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="text-sm text-slate-600">{subtitle}</p>
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs">
          <h2 className="text-base font-bold text-slate-900">Sign in to manage your business</h2>
          <p className="mt-1 text-sm text-slate-600">
            All records are strictly isolated by your business tenant ID in Cloud Firestore.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              Sign in with Google
            </button>
            <Link
              href="/login"
              className="rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              Sign in with Email
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!activeBusiness) {
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
          <h2 className="text-base font-bold text-blue-950">Complete your 5-minute Business Setup</h2>
          <p className="mt-1 text-sm text-blue-900">
            Create your multi-tenant workspace to configure currency (INR/USD), tax rules, and unlock
            this module.
          </p>
          <Link
            href="/onboarding"
            className="mt-4 inline-flex rounded-xl bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Launch Onboarding Wizard →
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
