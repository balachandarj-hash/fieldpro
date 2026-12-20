import type { BusinessEntitlements, BusinessUsage } from '@fieldpro/shared-models';

export type QuotaResource =
  | 'customers'
  | 'monthly_jobs'
  | 'monthly_quotations'
  | 'monthly_invoices'
  | 'technicians';

export interface QuotaCheckResult {
  allowed: boolean;
  resource: QuotaResource;
  current: number;
  limit: number;
  usagePercent: number;
  isNearLimit: boolean; // >= 80%
  reason?: string;
}

const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'grace_period']);

export function isEntitlementActive(entitlements: BusinessEntitlements): boolean {
  return ACTIVE_SUBSCRIPTION_STATUSES.has(entitlements.status);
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
      current = usage.activeTechnicians;
      limit = entitlements.maxTechnicians;
      break;
  }

  const usagePercent = limit > 0 ? Math.min(100, Math.round((current / limit) * 100)) : 100;
  const allowed = current < limit;

  return {
    allowed,
    resource,
    current,
    limit,
    usagePercent,
    isNearLimit: usagePercent >= 80,
    reason: allowed
      ? undefined
      : `Plan limit reached (${current}/${limit}) for ${resource.replace('_', ' ')}. Upgrade to FieldPro Pro to continue adding records.`,
  };
}
