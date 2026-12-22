import type { BusinessEntitlements, BusinessUsage } from '@fieldpro/shared-models';

export type QuotaResource =
  | 'customers'
  | 'monthly_jobs'
  | 'monthly_quotations'
  | 'monthly_invoices'
  | 'technicians'
  | 'users';

export interface QuotaCheckResult {
  allowed: boolean;
  resource: QuotaResource;
  current: number;
  limit: number;
  isUnlimited: boolean;
  usagePercent: number;
  isNearLimit: boolean; // >= 80%
  reason?: string;
}

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'grace_period']);

export function isEntitlementActive(entitlements: BusinessEntitlements): boolean {
  return ACTIVE_SUBSCRIPTION_STATUSES.has(entitlements.status);
}

export function isUnlimitedSeatCap(limit: number): boolean {
  return limit >= 50_000;
}

export function evaluateQuota(
  resource: QuotaResource,
  entitlements: BusinessEntitlements,
  usage: BusinessUsage,
): QuotaCheckResult {
  let current = 0;
  let limit = 0;

  switch (resource) {
    case 'customers':
      current = usage.totalCustomers;
      limit = entitlements.maxCustomers;
      break;
    case 'monthly_jobs':
      current = usage.monthlyJobs;
      limit = entitlements.maxMonthlyJobs;
      break;
    case 'monthly_quotations':
      current = usage.monthlyQuotations;
      limit = entitlements.maxMonthlyQuotations;
      break;
    case 'monthly_invoices':
      current = usage.monthlyInvoices;
      limit = entitlements.maxMonthlyInvoices;
      break;
    case 'technicians':
    case 'users':
      current = usage.activeTechnicians;
      limit = entitlements.maxTechnicians;
      break;
  }

  const isUnlimited = isUnlimitedSeatCap(limit);
  const usagePercent = isUnlimited
    ? 0
    : limit > 0
      ? Math.min(100, Math.round((current / limit) * 100))
      : 100;
  const allowed = isUnlimited || current < limit;

  return {
    allowed,
    resource,
    current,
    limit,
    isUnlimited,
    usagePercent,
    isNearLimit: !isUnlimited && usagePercent >= 80,
    reason: allowed
      ? undefined
      : resource === 'users' || resource === 'technicians'
        ? `Free plan allows only ${limit} user. Upgrade to FieldPro Pro to add unlimited Admins, Normal Users, and Field Technicians.`
        : `Plan limit reached (${current}/${limit}) for ${resource.replace('_', ' ')}. Upgrade to FieldPro Pro to continue adding records.`,
  };
}
