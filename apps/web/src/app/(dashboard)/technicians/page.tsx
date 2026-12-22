'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { HardHat, Plus, Shield, UserCheck, Users } from 'lucide-react';
import type {
  BusinessRole,
  Membership,
  Technician,
  TechnicianAvailability,
} from '@fieldpro/shared-models';
import { isUnlimitedSeatCap } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import {
  addBusinessStaffMember,
  subscribeBusinessMemberships,
  subscribeTechnicians,
  updateBusinessStaffMember,
  updateTechnicianAvailability,
} from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

const ROLE_LABELS: Record<BusinessRole, { label: string; desc: string; badge: string }> = {
  business_owner: {
    label: 'Business Owner',
    desc: 'Full workspace, billing & staff control',
    badge: 'bg-slate-900 text-white',
  },
  business_admin: {
    label: 'Company Admin',
    desc: 'Operations, settings & staff management',
    badge: 'bg-blue-100 text-blue-800',
  },
  staff: {
    label: 'Normal User',
    desc: 'Customers, jobs, quotes, invoices & payments',
    badge: 'bg-sky-100 text-sky-800',
  },
  technician: {
    label: 'Field Technician',
    desc: 'Assigned jobs, checklists & service photos only',
    badge: 'bg-emerald-100 text-emerald-800',
  },
};

export default function TeamAndStaffPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [showForm, setShowForm] = useState(false);

  // Add Staff Form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Exclude<BusinessRole, 'business_owner'>>('technician');
  const [skillsText, setSkillsText] = useState('Installation, Diagnostics, Preventive Maintenance');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const isManager =
    membership?.role === 'business_owner' || membership?.role === 'business_admin';

  useEffect(() => {
    if (!activeBusiness || !user) return;
    const unsubs: Array<() => void> = [];
    if (isManager) {
      unsubs.push(
        subscribeBusinessMemberships(activeBusiness.businessId, setMemberships, (err) =>
          setError(err.message),
        ),
      );
    }
    unsubs.push(
      subscribeTechnicians(
        activeBusiness.businessId,
        membership?.role,
        user.uid,
        setTechnicians,
        (err) => setError(err.message),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [activeBusiness, isManager, membership?.role, user]);

  const activeUsersCount = memberships.filter((m) => m.status !== 'revoked').length || 1;
  const maxSeats = activeBusiness?.entitlements.maxTechnicians ?? 1;
  const isProUnlimited =
    activeBusiness?.entitlements.planId === 'pro' || isUnlimitedSeatCap(maxSeats);
  const canAddMoreUsers = isProUnlimited || activeUsersCount < maxSeats;

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      await addBusinessStaffMember({
        business: activeBusiness,
        actorUid: user.uid,
        activeMemberCount: activeUsersCount,
        displayName: name,
        email,
        role,
        phone,
        skills: skillsText.split(','),
      });
      setNotice(`Added ${name} as ${ROLE_LABELS[role].label}.`);
      setName('');
      setEmail('');
      setPhone('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add staff member.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Team & Staff Management"
      subtitle="Manage Company Admins, Normal Users, and Field Technicians with role-based permissions."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Team &amp; Staff</h1>
            <p className="mt-1 text-sm text-slate-600">
              {activeUsersCount} active user(s) ·{' '}
              {isProUnlimited ? (
                <span className="font-semibold text-emerald-700">Unlimited users (Pro Plan)</span>
              ) : (
                <span className="font-semibold text-amber-700">
                  {activeUsersCount} / 1 user allowed on Free Plan
                </span>
              )}
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              id="add-staff-btn"
              disabled={!canAddMoreUsers}
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {showForm ? 'Close Form' : 'Add Staff Member'}
            </button>
          )}
        </div>

        {/* Free Plan 1-User Upgrade Gate */}
        {!canAddMoreUsers && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
            <div>
              <p className="font-bold">Free Plan Limit: Only 1 User Allowed</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Your Free plan includes 1 user seat (Business Owner). Upgrade to FieldPro Pro to
                add unlimited Company Admins, Normal Users, and Field Technicians.
              </p>
            </div>
            <Link
              href="/subscription"
              className="rounded-lg bg-amber-700 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-800"
            >
              Upgrade to Pro (Unlimited Users)
            </Link>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800"
          >
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-800">
            {notice}
          </div>
        )}

        {/* Role Legend */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-800">
              <Shield className="h-4 w-4" />
              Company Admin
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Full operational control, business settings, and adding/managing company staff.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-800">
              <Users className="h-4 w-4" />
              Normal User (Office Staff)
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Create &amp; manage customers, jobs, quotations, invoices, payments, and reminders.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-800">
              <HardHat className="h-4 w-4" />
              Field Technician
            </div>
            <p className="mt-1 text-xs text-slate-600">
              View &amp; update assigned jobs, checklists, and service photos only (no billing
              access).
            </p>
          </div>
        </div>

        {/* Add Staff Member Form (Pro Unlimited) */}
        {showForm && isManager && canAddMoreUsers && (
          <form
            onSubmit={handleAddStaff}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">Add Company Staff Member</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Full Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                type="email"
                placeholder="Work Email *"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as Exclude<BusinessRole, 'business_owner'>)
                }
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="business_admin">Company Admin (Full Operations + Staff)</option>
                <option value="staff">Normal User / Office Staff (CRM, Jobs &amp; Billing)</option>
                <option value="technician">Field Technician (Assigned Jobs &amp; Photos Only)</option>
              </select>
              <input
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              {role === 'technician' && (
                <input
                  placeholder="Field Skills (comma-separated)"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
                />
              )}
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
                {saving ? 'Adding...' : 'Add Staff Member'}
              </button>
            </div>
          </form>
        )}

        {/* Company Users & Roles Table (Owner / Admin view) */}
        {isManager && memberships.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <UserCheck className="h-4 w-4 text-blue-700" />
                Company Users &amp; Staff Roles ({memberships.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {memberships.map((m) => {
                    const meta = ROLE_LABELS[m.role] ?? ROLE_LABELS.staff;
                    const isOwnerRow = m.role === 'business_owner';
                    return (
                      <tr key={m.membershipId}>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{m.displayName}</div>
                          <div className="text-xs text-slate-500">{m.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          {isOwnerRow ? (
                            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.badge}`}>
                              {meta.label}
                            </span>
                          ) : (
                            <select
                              value={m.role}
                              onChange={(e) =>
                                void updateBusinessStaffMember({
                                  membershipId: m.membershipId,
                                  role: e.target.value as Exclude<BusinessRole, 'business_owner'>,
                                }).catch((err) =>
                                  setError(err instanceof Error ? err.message : 'Role update failed.'),
                                )
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700"
                            >
                              <option value="business_admin">Company Admin</option>
                              <option value="staff">Normal User</option>
                              <option value="technician">Field Technician</option>
                            </select>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              m.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800'
                                : m.status === 'invited'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-red-100 text-red-700'
                            }`}
                          >
                            {m.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {!isOwnerRow && (
                            <button
                              type="button"
                              onClick={() =>
                                void updateBusinessStaffMember({
                                  membershipId: m.membershipId,
                                  status: m.status === 'revoked' ? 'active' : 'revoked',
                                }).catch((err) =>
                                  setError(
                                    err instanceof Error ? err.message : 'Status update failed.',
                                  ),
                                )
                              }
                              className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                                m.status === 'revoked'
                                  ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-red-50 text-red-700 hover:bg-red-100'
                              }`}
                            >
                              {m.status === 'revoked' ? 'Restore' : 'Revoke'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Field Technician Dispatch Roster */}
        <div className="space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Field Technicians Dispatch Roster ({technicians.length})
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {technicians.map((tech) => (
              <div
                key={tech.technicianId}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{tech.name}</h3>
                    <p className="text-xs text-slate-500">
                      {tech.phone} · {tech.email}
                    </p>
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
      </div>
    </WorkspaceGate>
  );
}
