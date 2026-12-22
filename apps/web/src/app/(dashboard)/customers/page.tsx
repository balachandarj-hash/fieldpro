'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Archive, Plus, Search, Wrench } from 'lucide-react';
import type { Customer, EquipmentProfile } from '@fieldpro/shared-models';
import { evaluateQuota } from '@fieldpro/business-rules';
import { useAuth } from '@/lib/auth';
import { archiveCustomer, createCustomer, subscribeCustomers } from '@/lib/fsm-service';
import { WorkspaceGate } from '@/components/WorkspaceGate';

export default function CustomersPage() {
  const { user, activeBusiness, membership } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [customerType, setCustomerType] = useState<'residential' | 'commercial'>('residential');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [acBrand, setAcBrand] = useState('');
  const [acType, setAcType] = useState('');
  const [acCapacity, setAcCapacity] = useState('');
  const [notes, setNotes] = useState('');

  const isManager =
    membership?.role === 'business_owner' ||
    membership?.role === 'business_admin' ||
    membership?.role === 'staff';

  useEffect(() => {
    if (!activeBusiness) return;
    return subscribeCustomers(
      activeBusiness.businessId,
      (list) => setCustomers(list),
      (err) => setError(err.message),
    );
  }, [activeBusiness]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.city.toLowerCase().includes(q),
    );
  }, [customers, search]);

  const quota = activeBusiness
    ? evaluateQuota('customers', activeBusiness.entitlements, {
        ...activeBusiness.usage,
        totalCustomers: customers.length,
      })
    : null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness || !user) return;
    setError(null);
    setSaving(true);
    try {
      const equipment: EquipmentProfile[] = acBrand.trim()
        ? [
            {
              id: `eq_${Date.now().toString(36)}`,
              type: acType,
              brand: acBrand.trim(),
              capacity: acCapacity.trim() || null,
              model: null,
              serialNumber: null,
              installedDate: null,
            },
          ]
        : [];
      await createCustomer({
        business: activeBusiness,
        currentCustomerCount: customers.length,
        uid: user.uid,
        name,
        phone,
        email,
        customerType,
        line1,
        city,
        state: stateRegion,
        postalCode,
        notes,
        equipment,
      });
      setName('');
      setPhone('');
      setEmail('');
      setLine1('');
      setCity('');
      setStateRegion('');
      setPostalCode('');
      setAcBrand('');
      setNotes('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create customer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WorkspaceGate
      title="Customer Management"
      subtitle="Manage residential and commercial contacts, equipment/asset profiles, and service history."
    >
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Customers</h1>
            <p className="mt-1 text-sm text-slate-600">
              {customers.length} active customers
              {quota ? ` · Plan quota: ${quota.current}/${quota.limit}` : ''}
            </p>
          </div>
          {isManager && (
            <button
              type="button"
              id="add-customer-btn"
              onClick={() => setShowForm((v) => !v)}
              className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" />
              {showForm ? 'Close Form' : 'Add Customer'}
            </button>
          )}
        </div>

        {quota?.isNearLimit && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            You have used {quota.usagePercent}% of your customer limit ({quota.current}/{quota.limit}
            ). Upgrade to FieldPro Pro for unlimited customers.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        {showForm && isManager && (
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <h2 className="text-base font-bold text-slate-900">New Customer &amp; Equipment / Asset</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <input
                required
                placeholder="Customer Full Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="Phone Number *"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="email"
                placeholder="Email (optional)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <select
                value={customerType}
                onChange={(e) => setCustomerType(e.target.value as 'residential' | 'commercial')}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              >
                <option value="residential">Residential</option>
                <option value="commercial">Commercial</option>
              </select>
              <input
                required
                placeholder="Street Address *"
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
              />
              <input
                required
                placeholder="City *"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder="State *"
                value={stateRegion}
                onChange={(e) => setStateRegion(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <input
                required
                placeholder={activeBusiness?.country === 'IN' ? 'PIN Code *' : 'ZIP Code *'}
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold text-slate-500 uppercase">
                Primary Equipment / Asset (Optional)
              </p>
              <div className="mt-2 grid gap-4 sm:grid-cols-3">
                <input
                  placeholder="Asset Type (e.g. Split AC, Pump, Inverter, CCTV)"
                  value={acType}
                  onChange={(e) => setAcType(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  placeholder="Brand / Make (e.g. Daikin, Bosch, Kirloskar)"
                  value={acBrand}
                  onChange={(e) => setAcBrand(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
                <input
                  placeholder="Capacity / Spec (e.g. 1.5 Ton, 5 kW, 200L)"
                  value={acCapacity}
                  onChange={(e) => setAcCapacity(e.target.value)}
                  className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Service notes or gate instructions..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-3 block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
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
                {saving ? 'Saving...' : 'Save Customer'}
              </button>
            </div>
          </form>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, phone, or city..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm shadow-xs focus:border-blue-600 focus:outline-none"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No customers found yet. Click <strong>Add Customer</strong> to create your first record
            in <code>fieldpro-db</code>.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((c) => (
              <div
                key={c.customerId}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-slate-900">{c.name}</h3>
                      <p className="text-xs text-slate-500">{c.phone}</p>
                    </div>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 capitalize">
                      {c.customerType}
                    </span>
                  </div>
                  <p className="mt-2.5 text-xs text-slate-600">
                    {c.address.line1}, {c.address.city}, {c.address.state} {c.address.postalCode}
                  </p>
                  {c.equipmentProfiles.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {c.equipmentProfiles.map((eq) => (
                        <span
                          key={eq.id}
                          className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-800"
                        >
                          <Wrench className="h-3 w-3" />
                          {eq.brand} {eq.type} {eq.capacity ? `(${eq.capacity})` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {isManager && (
                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-400">
                      {c.email || 'No email'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void archiveCustomer(c.customerId)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </WorkspaceGate>
  );
}
