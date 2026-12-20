'use client';

import React, { useEffect, useState } from 'react';
import { Bot, BookOpen, LifeBuoy, Send } from 'lucide-react';
import type { SupportCategory } from '@fieldpro/shared-models';
import { useAuth } from '@/lib/auth';
import {
  askGeminiSupportAssistant,
  createSupportThreadDirect,
  subscribeSupportConversations,
  subscribeSupportMessages,
  type SupportThreadMessage,
  type SupportThreadMeta,
} from '@/lib/support-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

const VERIFIED_GUIDES = [
  {
    id: 'KB-01',
    title: 'Creating & Managing Customers',
    summary: 'Add residential/commercial customers, equipment/asset profiles, and soft-archive old contacts. Free cap: 25 customers.',
  },
  {
    id: 'KB-02',
    title: 'Service Jobs, Checklists & Photos',
    summary: 'Assign technicians, track Scheduled → Completed status, and upload up to 5 compressed Before & 5 After photos.',
  },
  {
    id: 'KB-03',
    title: 'PDF Quotations & 1-Click Invoices',
    summary: 'Build GST (INR) or Sales Tax (USD) quotes, download A4 PDFs, approve, and convert to an invoice in one click.',
  },
  {
    id: 'KB-05',
    title: 'Subscriptions (India, USA & Android)',
    summary: 'Razorpay (IN Web), Stripe (US Web), or Google Play Billing (Android). One Pro plan unlocks Web and Android.',
  },
];

export default function SupportPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [threads, setThreads] = useState<SupportThreadMeta[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportThreadMessage[]>([]);
  const [input, setInput] = useState('');
  const [category, setCategory] = useState<SupportCategory>('how_to');
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const isManager =
    membership?.role === 'business_owner' || membership?.role === 'business_admin';

  useEffect(() => {
    if (!activeBusiness || !user) return;
    return subscribeSupportConversations(
      activeBusiness.businessId,
      user.uid,
      isManager,
      (list) => {
        setThreads(list);
        setSelectedId((prev) => prev ?? list[0]?.conversationId ?? null);
      },
      (err) => setError(err.message),
    );
  }, [activeBusiness, isManager, user]);

  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    return subscribeSupportMessages(selectedId, setMessages, (err) => setError(err.message));
  }, [selectedId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user || !input.trim()) return;
    setError(null);
    setNotice(null);
    setSending(true);
    const text = input.trim();
    try {
      const res = await askGeminiSupportAssistant({
        businessId: activeBusiness.businessId,
        conversationId: selectedId,
        subject: text.slice(0, 80),
        message: text,
      });
      setSelectedId(res.conversationId);
      setInput('');
      if (res.escalated && res.ticketNumber) {
        setNotice(`Escalated automatically to human support under ticket ${res.ticketNumber}.`);
      }
    } catch {
      // If Cloud Functions aren't deployed yet in local/Starter sandbox, persist the user ticket thread cleanly in Firestore
      try {
        const newId = await createSupportThreadDirect({
          businessId: activeBusiness.businessId,
          userUid: user.uid,
          subject: text.slice(0, 80),
          category,
          initialMessage: text,
        });
        setSelectedId(newId);
        setInput('');
        setNotice(
          'Your support request has been logged in Firestore. Live Gemini AI replies activate once backend Cloud Functions (`askSupportAssistant`) and GEMINI_API_KEY are deployed.',
        );
      } catch (innerErr) {
        setError(innerErr instanceof Error ? innerErr.message : 'Unable to send support request.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <WorkspaceGate
      title="Help & AI Support"
      subtitle="Ask the Gemini-powered FieldPro assistant grounded in official docs, or track escalated human support tickets."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Help &amp; AI Support</h1>
          <p className="mt-1 text-sm text-slate-600">
            Grounded strictly in verified FieldPro guides. Billing disputes, refunds, security
            incidents, and ownership requests escalate automatically to human support.
          </p>
        </div>

        {/* Verified Help Knowledge Base */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {VERIFIED_GUIDES.map((g) => (
            <div key={g.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-blue-700">
                <BookOpen className="h-3.5 w-3.5" />
                <span>{g.id}</span>
              </div>
              <h2 className="mt-1.5 text-sm font-bold text-slate-900">{g.title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{g.summary}</p>
            </div>
          ))}
        </section>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-xs text-blue-900">
            {notice}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Ticket & Conversation List */}
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-sm font-bold text-slate-900">Your Support Threads</h2>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                + New Thread
              </button>
            </div>
            {threads.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500">
                No conversations yet. Ask a question on the right to start a thread.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {threads.map((th) => (
                  <button
                    key={th.conversationId}
                    type="button"
                    onClick={() => setSelectedId(th.conversationId)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors ${
                      selectedId === th.conversationId
                        ? 'border-blue-700 bg-blue-50/60'
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-slate-700">
                        {th.ticketNumber ?? 'AI Chat'}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                        {th.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs font-semibold text-slate-900">
                      {th.subject}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* Active Chat & Ask Panel */}
          <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-blue-700" />
                <div>
                  <h2 className="text-sm font-bold text-slate-900">FieldPro AI Support Assistant</h2>
                  <p className="text-[11px] text-slate-500">
                    Powered by Google Gemini (backend Secret Manager) · KB Grounded
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <LifeBuoy className="h-4 w-4 text-blue-700" />
                Auto-Escalation Active
              </span>
            </div>

            <div className="my-4 max-h-80 space-y-3 overflow-y-auto">
              {messages.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500">
                  Ask how to create customers, dispatch jobs, generate GST/Sales Tax PDFs, manage
                  subscriptions, or request human billing help.
                </p>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.messageId}
                    className={`rounded-xl p-3.5 text-sm ${
                      m.sender === 'user'
                        ? 'ml-8 bg-blue-700 text-white'
                        : 'mr-8 border border-slate-200 bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.citations.length > 0 && (
                      <p className="mt-2 text-[11px] font-semibold text-blue-700">
                        Sources: {m.citations.join(' · ')}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSend} className="space-y-2 border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as SupportCategory)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs text-slate-700"
                >
                  <option value="how_to">How-to Question</option>
                  <option value="billing_dispute">Billing Dispute (Escalate)</option>
                  <option value="refund">Refund Request (Escalate)</option>
                  <option value="technical_issue">Technical Issue</option>
                  <option value="security_incident">Security Incident (Critical)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  required
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask FieldPro AI Support..."
                  className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {sending ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </WorkspaceGate>
  );
}
