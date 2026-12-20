import React from 'react';
import Link from 'next/link';

export interface ModuleScaffoldProps {
  title: string;
  subtitle: string;
  phaseTarget: string;
  primaryActionLabel: string;
  capabilities: string[];
  firestoreCollection: string;
}

export function ModuleScaffold({
  title,
  subtitle,
  phaseTarget,
  primaryActionLabel,
  capabilities,
  firestoreCollection,
}: ModuleScaffoldProps) {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>
        <button
          type="button"
          disabled
          title={`Connects to Firestore in ${phaseTarget}`}
          className="inline-flex items-center justify-center rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white opacity-60 cursor-not-allowed"
        >
          {primaryActionLabel}
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">
              Module Foundation Ready — Live Backend Connects in {phaseTarget}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">
              Multi-tenant Firestore collection:{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-slate-800">
                {firestoreCollection}
              </code>{' '}
              (strictly scoped by <code className="font-mono">businessId</code>)
            </p>
          </div>
          <Link
            href="/onboarding"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Preview Onboarding
          </Link>
        </div>

        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {capabilities.map((cap) => (
            <li
              key={cap}
              className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-slate-700"
            >
              {cap}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
