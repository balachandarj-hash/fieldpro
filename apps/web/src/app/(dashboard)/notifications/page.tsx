'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CalendarClock, Check, CheckCircle2, Plus } from 'lucide-react';
import type {
  AppNotification,
  Customer,
  Reminder,
  ReminderChannel,
  ReminderType,
} from '@fieldpro/shared-models';
import { useAuth } from '@/lib/auth';
import {
  createReminder,
  markNotificationRead,
  subscribeCustomers,
  subscribeNotifications,
  subscribeReminders,
  updateReminderStatus,
} from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function NotificationsPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [showReminderForm, setShowReminderForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Reminder form fields
  const [type, setType] = useState<ReminderType>('service_followup');
  const [customerId, setCustomerId] = useState('');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [dueAtLocal, setDueAtLocal] = useState(() =>
    new Date(Date.now() + 86_400_000).toISOString().slice(0, 16),
  );

  const isManager =
    membership?.role === 'business_owner' ||
    membership?.role === 'business_admin' ||
    membership?.role === 'staff';

  useEffect(() => {
    if (!activeBusiness || !user) return;
    const u1 = subscribeNotifications(activeBusiness.businessId, user.uid, setNotifications);
    const u2 = subscribeReminders(activeBusiness.businessId, membership?.role, user.uid, setReminders);
    const u3 = subscribeCustomers(activeBusiness.businessId, setCustomers);
    return () => {
      u1();
      u2();
      u3();
    };
  }, [activeBusiness, membership?.role, user]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    setError(null);
    setSaving(true);
    try {
      const channels: ReminderChannel[] = ['in_app', 'push'];
      await createReminder({
        businessId: activeBusiness.businessId,
        uid: user.uid,
        assignedUid: user.uid,
        type,
        customerId: customerId || null,
        title,
        message,
        dueAtIso: new Date(dueAtLocal).toISOString(),
        channels,
      });
      setTitle('');
      setMessage('');
      setShowReminderForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create reminder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Notifications & Follow-up Reminders"
      subtitle="Stay ahead of job assignments, AMC renewals, recurring service follow-ups, and overdue invoices."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Notifications &amp; Reminders
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {unreadCount} unread notification(s) · {reminders.filter((r) => r.status === 'pending').length}{' '}
              upcoming reminder(s)
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              onClick={() => setShowReminderForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              {showReminderForm ? 'Close Form' : 'Schedule Reminder'}
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {showReminderForm && isManager && (
          <form
            onSubmit={handleCreateReminder}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">New Follow-Up / AMC Reminder</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ReminderType)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="service_followup">Service Follow-Up</option>
                <option value="amc_renewal">AMC Renewal</option>
                <option value="invoice_due">Invoice Due Reminder</option>
                <option value="job_upcoming">Upcoming Job Alert</option>
              </select>
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Link Customer (Optional)</option>
                {customers.map((c) => (
                  <option key={c.customerId} value={c.customerId}>
                    {c.name}
                  </option>
                ))}
              </select>
              <input
                type="datetime-local"
                required
                value={dueAtLocal}
                onChange={(e) => setDueAtLocal(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Reminder Title (e.g. 6-Month Preventive Service Follow-Up) *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2 lg:col-span-3"
              />
            </div>
            <textarea
              rows={2}
              required
              placeholder="Message or action note..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-3 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowReminderForm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                {saving ? 'Scheduling...' : 'Save Reminder'}
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* In-App Notifications */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">Notifications Inbox</h2>
            </div>

            {notifications.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No notifications yet. Job assignments, completed jobs, and due reminders appear here
                automatically.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.notificationId}
                    className={`rounded-xl border p-4 ${
                      n.isRead ? 'border-slate-100 bg-slate-50' : 'border-blue-200 bg-blue-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{n.title}</p>
                        <p className="mt-0.5 text-xs text-slate-600">{n.body}</p>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {new Date(n.createdAt).toLocaleString()}
                        </p>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.notificationId)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-blue-700 shadow-xs hover:bg-blue-50"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Read
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Scheduled Follow-up & AMC Reminders */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-blue-700" />
              <h2 className="text-base font-bold text-slate-900">Follow-up &amp; AMC Reminders</h2>
            </div>

            {reminders.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No reminders scheduled yet. Create seasonal AC servicing or AMC renewal reminders to
                retain customers automatically.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {reminders.map((r) => (
                  <div
                    key={r.reminderId}
                    className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                          {r.type.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-semibold text-slate-500 capitalize">
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">{r.title}</p>
                      <p className="text-xs text-slate-600">{r.message}</p>
                      <p className="mt-1 text-[11px] text-slate-400">
                        Due: {new Date(r.dueAt).toLocaleString()}
                      </p>
                    </div>
                    {r.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => void updateReminderStatus(r.reminderId, 'completed')}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Done
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </WorkspaceGate>
  );
}
