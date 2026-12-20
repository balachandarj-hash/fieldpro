import React from 'react';

export function BrandLogo({
  compact = false,
  dark = false,
}: {
  compact?: boolean;
  dark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#1D4ED8" />
        <path d="M18 18H46V26H27V31H42V39H27V48H18V18Z" fill="#FFFFFF" />
        <circle cx="44" cy="44" r="6" fill="#38BDF8" />
      </svg>
      {!compact && (
        <span
          className={`text-lg font-bold tracking-tight ${
            dark ? 'text-white' : 'text-slate-900'
          }`}
        >
          Field<span className="text-blue-600">Pro</span>
        </span>
      )}
    </span>
  );
}
