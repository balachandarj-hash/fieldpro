import React from 'react';
import Link from 'next/link';
import { BrandLogo } from './BrandLogo';

export function MarketingFooter() {
  return (
    <footer className="border-t border-slate-200 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="space-y-3 md:col-span-2">
            <BrandLogo dark />
            <p className="max-w-md text-sm leading-relaxed text-slate-400">
              FieldPro is the multi-tenant Field Service Management platform built for HVAC,
              plumbing, electrical, solar, appliance repair, maintenance, and all growing field
              service teams worldwide.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-white uppercase">Product</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/features" className="hover:text-white">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-white">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-white">
                  Pricing
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-white">
                  Start Free
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-white">
                  Help &amp; Support
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold tracking-wider text-white uppercase">Legal</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/privacy" className="hover:text-white">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-white">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-white">
                  Platform Admin
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} FieldPro SaaS Platform. All rights reserved.</p>
          <p>Web App + Native Android App • INR (GST) &amp; USD (Sales Tax)</p>
        </div>
      </div>
    </footer>
  );
}
