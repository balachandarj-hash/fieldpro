'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Plus } from 'lucide-react';
import type { Technician, TechnicianAvailability } from '@fieldpro/shared-models';
import { evaluateQuota } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  addTechnicianProfile,
  subscribeTechnicians,
  updateTechnicianAvailability,
} from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function TechniciansPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [skillsText, setSkillsText] = useState('Installation, Diagnostics, Preventive Maintenance');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isManager =
    membership?.role === 'business_owner' || membership?.role === 'business_admin';

  useEffect(() => {
    if (!activeBusiness || !user) return;
    return subscribeTechnicians(
      activeBusiness.businessId,
      membership?.role,
      user.uid,
      (list) => setTechnicians(list),
      (err) => setError(err.message),
    );
  }, [activeBusiness, membership?.role, user]);

  const quota = activeBusiness
    ? evaluateQuota('technicians', activeBusiness.entitlements, activeBusiness.usage)
    : null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setError(null);
    setSaving(true);
    try {
      await addTechnicianProfile({
        business: activeBusiness,
        name,
        phone,
        email,
        skills: skillsText.split(','),
      });
      setName('');
      setPhone('');
      setEmail('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add technician.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Technician Management"
      subtitle="Manage technician availability, trade skills, and role-scoped team seats."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Technicians</h1>
            <p className="mt-1 text-sm text-slate-600">
              {technicians.length} active profile(s)
              {quota ? ` · Plan seats: ${quota.current}/${quota.limit}` : ''}
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              Add Technician
            </button>
          )}
        </div>

        {quota && !quota.allowed && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>
              Your Free plan includes 1 technician seat (Owner). Upgrade to FieldPro Pro to add up
              to 10 team technicians with role-scoped Android access.
            </span>
            <Link
              href="/subscription"
              className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white hover:bg-amber-800"
            >
              View Pro Plan
            </Link>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        {showForm && isManager && (
          <form
            onSubmit={handleAdd}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">New Technician Profile</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Technician Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Phone *"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Email *"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                placeholder="Skills (comma-separated)"
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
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
                {saving ? 'Saving...' : 'Save Technician'}
              </button>
            </div>
          </form>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {technicians.map((tech) => (
            <div
              key={tech.technicianId}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{tech.name}</h3>
                  <p className="text-xs text-slate-500">{tech.phone} · {tech.email}</p>
                </div>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    tech.availabilityStatus === 'available'
                      ? 'bg-emerald-50 text-emerald-700'
                      : tech.availabilityStatus === 'on_job'
                        ? 'bg-amber-50 text-amber-800'
                        : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {tech.availabilityStatus.replace('_', ' ')}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {tech.skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>

              {isManager && (
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">Status</span>
                  <select
                    value={tech.availabilityStatus}
                    onChange={(e) =>
                      void updateTechnicianAvailability(
                        tech.technicianId,
                        e.target.value as TechnicianAvailability,
                      )
                    }
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                  >
                    <option value="available">Available</option>
                    <option value="on_job">On Job</option>
                    <option value="off_duty">Off Duty</option>
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </WorkspaceGate>
  );
}
