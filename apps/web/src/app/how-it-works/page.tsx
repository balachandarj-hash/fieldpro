'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Play,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';
import { MarketingHeader } from '@/components/MarketingHeader';
import { MarketingFooter } from '@/components/MarketingFooter';
import { useRegion } from '@/lib/region';

interface VideoChapter {
  id: string;
  title: string;
  summary: string;
  startSec: number;
  timestamp: string;
}

const VIDEO_CHAPTERS: VideoChapter[] = [
  {
    id: '01',
    title: 'Welcome & Platform Overview',
    summary: 'How FieldPro unites web dispatch, Android field teams, and billing.',
    startSec: 0.0,
    timestamp: '00:00',
  },
  {
    id: '02',
    title: 'Auto-Regional Setup & 16+ Trades',
    summary: 'Automatic IP currency (USD / INR), tax defaults, and trade presets.',
    startSec: 23.5,
    timestamp: '00:23',
  },
  {
    id: '03',
    title: 'Creating Your Free Account',
    summary: 'One-click Google Sign-In or work email signup with verification.',
    startSec: 48.1,
    timestamp: '00:48',
  },
  {
    id: '04',
    title: 'Onboarding Steps 1–2: Business Profile',
    summary: 'Company name, trade category, contact info, and service address.',
    startSec: 66.5,
    timestamp: '01:06',
  },
  {
    id: '05',
    title: 'Onboarding Steps 3–4: Services & Tax',
    summary: 'Core/custom services, Sales Tax or GST, and QT/INV prefixes.',
    startSec: 90.0,
    timestamp: '01:30',
  },
  {
    id: '06',
    title: 'Executive Business Dashboard',
    summary: 'Live KPIs, daily dispatch schedule, and Free/Pro usage meter.',
    startSec: 112.4,
    timestamp: '01:52',
  },
  {
    id: '07',
    title: 'Customers & Equipment History',
    summary: 'Residential & commercial profiles with serial numbers and history.',
    startSec: 132.4,
    timestamp: '02:12',
  },
  {
    id: '08',
    title: 'Service Jobs & Android Field App',
    summary: 'Job status lifecycle, checklists, and offline before/after photos.',
    startSec: 155.1,
    timestamp: '02:35',
  },
  {
    id: '09',
    title: 'Quotations, 1-Click Invoices & Payments',
    summary: 'Branded PDFs, 1-click Quote → Invoice, and payment recording.',
    startSec: 178.1,
    timestamp: '02:58',
  },
  {
    id: '10',
    title: 'Team Roles & Plan User Limits',
    summary: 'Company Admin, Normal User, Field Tech · Free = 1 vs Pro = Unlimited.',
    startSec: 200.5,
    timestamp: '03:20',
  },
  {
    id: '11',
    title: 'Regional Pricing & Pro Upgrade',
    summary: 'Stripe (US/Global), Razorpay (India), and Google Play Billing.',
    startSec: 227.2,
    timestamp: '03:47',
  },
  {
    id: '12',
    title: 'Super Admin Console & AI Support',
    summary: 'Multi-company plan control, suspension, staff roles, and Gemini AI.',
    startSec: 250.1,
    timestamp: '04:10',
  },
  {
    id: '13',
    title: 'Quick-Start Launch Checklist',
    summary: 'Five steps to go live with your service business today.',
    startSec: 273.4,
    timestamp: '04:33',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Create Your Free Account',
    desc: 'Sign in with Google for instant verified access (or use work email & password) at fieldpro-app.cloud.run.',
    icon: UserPlus,
    jumpSec: 48.1,
  },
  {
    step: '02',
    title: 'Finish 5-Minute Onboarding',
    desc: 'Pick from 16+ service trades, select your services, and let FieldPro auto-configure currency, GST/Sales Tax, and QT/INV numbering.',
    icon: Sparkles,
    jumpSec: 66.5,
  },
  {
    step: '03',
    title: 'Add Customers & Dispatch Jobs',
    desc: 'Log client equipment models and serial numbers, schedule jobs, and sync checklists plus before/after photos offline on Android.',
    icon: ClipboardList,
    jumpSec: 132.4,
  },
  {
    step: '04',
    title: 'Quote, Invoice & Collect Faster',
    desc: 'Send tax-ready PDF quotations, convert approved quotes to invoices in one click, and track Card, UPI, Bank, or Cash payments.',
    icon: FileText,
    jumpSec: 178.1,
  },
  {
    step: '05',
    title: 'Add Unlimited Staff on Pro',
    desc: 'Start free with 1 user (Owner). Upgrade to Pro anytime to invite unlimited Company Admins, Normal Users, and Field Technicians.',
    icon: Users,
    jumpSec: 200.5,
  },
];

export default function HowItWorksPage() {
  const { country } = useRegion();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);

  const activeChapterId = useMemo(() => {
    let active = VIDEO_CHAPTERS[0]!.id;
    for (const ch of VIDEO_CHAPTERS) {
      if (currentTime >= ch.startSec - 0.2) {
        active = ch.id;
      }
    }
    return active;
  }, [currentTime]);

  const jumpToChapter = (sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = sec;
    setCurrentTime(sec);
    void el.play().catch(() => {
      // Browser autoplay policy fallback — video is already seeked to the exact timestamp.
    });
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <MarketingHeader />

      <main className="flex-1">
        {/* HERO + VIDEO WALKTHROUGH */}
        <section className="border-b border-slate-200/80 bg-[#FAFBFD] py-12 lg:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <span className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold tracking-wide text-blue-700 uppercase">
                  <Volume2 className="h-3.5 w-3.5" />
                  Official Product Training · International US English · 4m 47s
                </span>
                <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.03em] text-slate-950 sm:text-5xl">
                  How FieldPro Works — Complete Onboarding &amp; Walkthrough
                </h1>
                <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
                  Watch the full step-by-step training video covering account signup, 5-minute
                  workspace onboarding, customer equipment tracking, job dispatch, tax-ready
                  quotations &amp; invoices, team roles, and platform administration.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  id="how-it-works-start-free"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-blue-800"
                >
                  Start Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="/videos/fieldpro-how-it-works.mp4"
                  download="FieldPro-How-It-Works-Training.mp4"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
                >
                  <Download className="h-4 w-4 text-slate-600" />
                  Download MP4
                </a>
              </div>
            </div>

            {/* VIDEO PLAYER + INTERACTIVE CHAPTER PLAYLIST */}
            <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-start">
              {/* Video Card */}
              <div className="lg:col-span-8">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 shadow-xl shadow-slate-900/10">
                  <video
                    ref={videoRef}
                    id="fieldpro-training-video"
                    controls
                    playsInline
                    preload="metadata"
                    poster="/videos/fieldpro-how-it-works-poster.jpg"
                    onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                    className="aspect-video w-full bg-slate-950"
                  >
                    <source src="/videos/fieldpro-how-it-works.mp4" type="video/mp4" />
                    Your browser does not support HTML5 video playback. You can{' '}
                    <a href="/videos/fieldpro-how-it-works.mp4" className="underline">
                      download the training video here
                    </a>
                    .
                  </video>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                      <PlayCircle className="h-4 w-4 text-blue-700" />
                      HD 720p · Voiceover + Captions
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Click any chapter on the right to jump straight to that step
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    Duration: 04:47 · en-US
                  </span>
                </div>
              </div>

              {/* Interactive Chapter List */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">Video Chapters</h2>
                    <p className="text-xs text-slate-500">13 guided walkthrough topics</p>
                  </div>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-bold text-blue-700">
                    Interactive
                  </span>
                </div>

                <div className="mt-3 max-h-[430px] space-y-1.5 overflow-y-auto pr-1">
                  {VIDEO_CHAPTERS.map((ch) => {
                    const isActive = activeChapterId === ch.id;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => jumpToChapter(ch.startSec)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-2.5 text-left transition-all ${
                          isActive
                            ? 'border-blue-200 bg-blue-50/90 shadow-2xs'
                            : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[11px] font-bold ${
                            isActive
                              ? 'bg-blue-700 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <Play className="h-2.5 w-2.5 fill-current" />
                          {ch.timestamp}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold ${
                              isActive ? 'text-blue-950' : 'text-slate-900'
                            }`}
                          >
                            {ch.title}
                          </div>
                          <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-slate-500">
                            {ch.summary}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5-STEP VISUAL WORKFLOW BREAKDOWN */}
        <section className="py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold tracking-[0.14em] text-blue-700 uppercase">
                Step-By-Step Onboarding &amp; Daily Operations
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
                From signup to your first paid invoice in 5 simple steps
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
                Whether you run a solo repair service on the Free plan or manage a multi-crew
                company on Pro, FieldPro keeps office staff and field technicians aligned in real
                time.
              </p>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-400">
                          STEP {item.step}
                        </span>
                      </div>
                      <h3 className="mt-4 text-sm font-bold text-slate-950">{item.title}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => jumpToChapter(item.jumpSec)}
                      className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      Watch this step
                    </button>
                  </div>
                );
              })}
            </div>

            {/* BOTTOM CTA BANNER */}
            <div className="mt-14 flex flex-col items-start justify-between gap-6 rounded-3xl bg-slate-950 px-7 py-9 text-white sm:px-10 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-blue-300">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Free Plan (1 User) · Pro Plan Unlimited Users ({country === 'IN' ? '₹299/mo' : '$9.99/mo'})
                </span>
                <h2 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  Ready to set up your FieldPro workspace?
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Start free in under 5 minutes — no credit card required. Upgrade anytime when you
                  add Company Admins, Normal Users, and Field Technicians.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex items-center rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
                >
                  Compare Free vs Pro
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
}
