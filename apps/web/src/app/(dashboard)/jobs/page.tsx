'use client';

import React, { useEffect, useState } from 'react';
import { Camera, CheckSquare, Plus, Square } from 'lucide-react';
import type { Customer, JobPriority, JobStatus, ServiceJob, Technician } from '@fieldpro/shared-models';
import { canTransitionJobStatus } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  createServiceJob,
  subscribeCustomers,
  subscribeJobs,
  subscribeTechnicians,
  toggleJobChecklistItem,
  transitionJobStatus,
} from '@/lib/fsm-service';
import { uploadServiceJobPhoto } from '@/lib/media-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

const STATUS_BADGE: Record<JobStatus, string> = {
  scheduled: 'bg-blue-50 text-blue-800',
  en_route: 'bg-sky-50 text-sky-800',
  in_progress: 'bg-amber-50 text-amber-800',
  completed: 'bg-emerald-50 text-emerald-800',
  canceled: 'bg-slate-100 text-slate-600',
};

export default function JobsPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [jobs, setJobs] = useState<ServiceJob[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Create Job Form
  const [customerId, setCustomerId] = useState('');
  const [technicianId, setTechnicianId] = useState('');
  const [title, setTitle] = useState('');
  const [serviceCategory, setServiceCategory] = useState('Repair');
  const [priority, setPriority] = useState<JobPriority>('normal');
  const [scheduledDate, setScheduledDate] = useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [description, setDescription] = useState('');

  const isManager =
    membership?.role === 'business_owner' ||
    membership?.role === 'business_admin' ||
    membership?.role === 'staff';

  useEffect(() => {
    if (!activeBusiness || !user) return;
    const u1 = subscribeJobs(activeBusiness.businessId, membership?.role, user.uid, setJobs, (e) =>
      setError(e.message),
    );
    const u2 = subscribeCustomers(activeBusiness.businessId, setCustomers);
    const u3 = subscribeTechnicians(
      activeBusiness.businessId,
      membership?.role,
      user.uid,
      setTechnicians,
    );
    return () => {
      u1();
      u2();
      u3();
    };
  }, [activeBusiness, membership?.role, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    const customer = customers.find((c) => c.customerId === customerId);
    if (!customer) {
      setError('Select an existing customer first (create one in Customers if empty).');
      return;
    }
    const tech = technicians.find((t) => t.technicianId === technicianId) ?? null;

    setError(null);
    setSaving(true);
    try {
      await createServiceJob({
        business: activeBusiness,
        currentMonthlyJobs: jobs.length,
        uid: user.uid,
        customer,
        technician: tech,
        title,
        serviceCategory,
        description,
        priority,
        scheduledStartAt: new Date(scheduledDate).toISOString(),
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create service job.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (job: ServiceJob, next: JobStatus) => {
    setError(null);
    try {
      await transitionJobStatus(job, next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const visibleJobs =
    statusFilter === 'all' ? jobs : jobs.filter((j) => j.status === statusFilter);

  return (
    <WorkspaceGate
      title="Service Job Management"
      subtitle="Schedule field service calls, assign technicians, complete trade checklists, and track live status."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Service Jobs</h1>
            <p className="mt-1 text-sm text-slate-600">
              {jobs.length} total job(s) · Real-time sync across Web &amp; Android
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              id="create-job-btn"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              {showForm ? 'Close Form' : 'Create Job'}
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {showForm && isManager && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Schedule Service Job</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <select
                required
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Select Customer *</option>
                {customers.map((c) => (
                  <option key={c.customerId} value={c.customerId}>
                    {c.name} ({c.address.city})
                  </option>
                ))}
              </select>
              <input
                required
                placeholder="Job Title (e.g. Repair, Install, Maintenance Visit) *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <select
                value={serviceCategory}
                onChange={(e) => setServiceCategory(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                {Array.from(
                  new Set([
                    ...(activeBusiness?.defaultServiceCategories ?? ['Repair', 'Installation', 'Maintenance']),
                    ...(activeBusiness?.servicesOffered ?? []),
                  ]),
                ).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <select
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="">Assign Technician (Optional)</option>
                {technicians.map((t) => (
                  <option key={t.technicianId} value={t.technicianId}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as JobPriority)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="low">Low Priority</option>
                <option value="normal">Normal Priority</option>
                <option value="high">High Priority</option>
                <option value="urgent">Urgent</option>
              </select>
              <input
                type="datetime-local"
                required
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Issue description or parts needed..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-3 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {saving ? 'Scheduling...' : 'Create Job'}
              </button>
            </div>
          </form>
        )}

        <div className="flex flex-wrap gap-2">
          {['all', 'scheduled', 'en_route', 'in_progress', 'completed', 'canceled'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold capitalize transition-colors ${
                statusFilter === st
                  ? 'bg-slate-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {st.replace('_', ' ')}
            </button>
          ))}
        </div>

        {visibleJobs.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No service jobs match this filter yet.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleJobs.map((job) => {
              const possibleNext: JobStatus[] = (
                ['en_route', 'in_progress', 'completed', 'canceled'] as JobStatus[]
              ).filter(
                (st) =>
                  canTransitionJobStatus(job.status, st) &&
                  (isManager || st !== 'canceled'),
              );

              return (
                <article
                  key={job.jobId}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {job.jobNumber}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${STATUS_BADGE[job.status]}`}
                        >
                          {job.status.replace('_', ' ')}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {job.serviceCategory}
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-base font-bold text-slate-900">{job.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {job.customerNameSnapshot} · {job.customerPhoneSnapshot} ·{' '}
                        {job.serviceAddressSnapshot}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Scheduled: {new Date(job.scheduledStartAt).toLocaleString()} · Technician:{' '}
                        {job.assignedTechnicianName ?? 'Unassigned'}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {possibleNext.map((next) => (
                        <button
                          key={next}
                          type="button"
                          onClick={() => void handleStatusChange(job, next)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                            next === 'completed'
                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                              : next === 'canceled'
                                ? 'border border-red-200 text-red-700 hover:bg-red-50'
                                : 'bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          Mark {next.replace('_', ' ')}
                        </button>
                      ))}
                    </div>
                  </div>

                  {job.checklist.length > 0 && (
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <p className="text-[11px] font-semibold text-slate-500 uppercase">
                        Field Service Checklist
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        {job.checklist.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => void toggleJobChecklistItem(job, item.id)}
                            className="flex items-start gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-left text-xs text-slate-700 hover:bg-slate-100"
                          >
                            {item.completed ? (
                              <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                            ) : (
                              <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                            )}
                            <span className={item.completed ? 'line-through text-slate-400' : ''}>
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Before & After Service Photos */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="font-semibold text-slate-700">Service Photos:</span>
                      <span>Before ({job.beforePhotos.length}/5)</span>
                      <span>After ({job.afterPhotos.length}/5)</span>
                    </div>
                    {user && (
                      <div className="flex flex-wrap gap-2">
                        {(['before', 'after'] as const).map((phase) => (
                          <label
                            key={phase}
                            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Camera className="h-3.5 w-3.5 text-blue-700" />
                            <span>Upload {phase === 'before' ? 'Before' : 'After'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (!file) return;
                                setError(null);
                                void uploadServiceJobPhoto({
                                  job,
                                  phase,
                                  file,
                                  uid: user.uid,
                                }).catch((err) =>
                                  setError(err instanceof Error ? err.message : 'Photo upload failed'),
                                );
                                e.target.value = '';
                              }}
                            />
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </WorkspaceGate>
  );
}
