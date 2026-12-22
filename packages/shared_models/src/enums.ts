export type CountryCode = 'IN' | 'US';
export type CurrencyCode = 'INR' | 'USD';
export type SupportedLocale = 'en-IN' | 'en-US' | 'ta-IN';

export type PlatformRole = 'user' | 'super_admin';
export type BusinessRole = 'business_owner' | 'business_admin' | 'staff' | 'technician';
export type MembershipStatus = 'active' | 'invited' | 'revoked';

export type BusinessCategory =
  | 'hvac'
  | 'ac_repair'
  | 'hvac_install'
  | 'plumbing'
  | 'electrical'
  | 'solar'
  | 'appliance_repair'
  | 'water_purifier'
  | 'security_cctv'
  | 'pest_control'
  | 'elevator_lift'
  | 'telecom_it'
  | 'landscaping'
  | 'cleaning_facility'
  | 'general_maintenance'
  | 'other_field_service';

export type BusinessStatus = 'active' | 'suspended' | 'pending_deletion';

export type CustomerType = 'residential' | 'commercial';

export type TechnicianAvailability = 'available' | 'on_job' | 'off_duty';

export type JobPriority = 'low' | 'normal' | 'high' | 'urgent';
export type JobStatus = 'scheduled' | 'en_route' | 'in_progress' | 'completed' | 'canceled';

export type QuotationStatus =
  | 'draft'
  | 'sent'
  | 'approved'
  | 'rejected'
  | 'expired'
  | 'converted';

export type InvoiceStatus =
  | 'draft'
  | 'sent'
  | 'partially_paid'
  | 'paid'
  | 'overdue'
  | 'void';

export type CustomerPaymentMethod =
  | 'cash'
  | 'upi'
  | 'bank_transfer'
  | 'card'
  | 'check'
  | 'other';

export type ReminderType =
  | 'service_followup'
  | 'amc_renewal'
  | 'invoice_due'
  | 'job_upcoming';

export type ReminderChannel = 'push' | 'email' | 'in_app';
export type ReminderStatus = 'pending' | 'sent' | 'completed' | 'dismissed';

export type PlanTier = 'free' | 'pro';
export type BillingInterval = 'none' | 'monthly' | 'annual';
export type PaymentProvider = 'none' | 'razorpay' | 'stripe' | 'google_play';

export type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'past_due'
  | 'grace_period'
  | 'canceled'
  | 'expired';

export type NotificationCategory =
  | 'job'
  | 'quotation'
  | 'invoice'
  | 'payment'
  | 'reminder'
  | 'subscription'
  | 'support'
  | 'system';

export type SupportCategory =
  | 'how_to'
  | 'billing_dispute'
  | 'refund'
  | 'security_incident'
  | 'account_ownership'
  | 'technical_issue';

export type SupportStatus =
  | 'ai_active'
  | 'escalated_open'
  | 'in_review'
  | 'resolved'
  | 'closed';

export type SupportPriority = 'low' | 'normal' | 'high' | 'critical';
