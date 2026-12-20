import type {
  BillingInterval,
  BusinessCategory,
  BusinessRole,
  BusinessStatus,
  CountryCode,
  CurrencyCode,
  CustomerPaymentMethod,
  CustomerType,
  InvoiceStatus,
  JobPriority,
  JobStatus,
  MembershipStatus,
  NotificationCategory,
  PaymentProvider,
  PlanTier,
  PlatformRole,
  QuotationStatus,
  ReminderChannel,
  ReminderStatus,
  ReminderType,
  SubscriptionStatus,
  SupportCategory,
  SupportPriority,
  SupportStatus,
  SupportedLocale,
  TechnicianAvailability,
} from './enums.js';

export type IsoTimestamp = string;

export interface PostalAddress {
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: CountryCode;
}

export interface UserProfile {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  phone?: string | null;
  photoUrl?: string | null;
  preferredLocale: SupportedLocale;
  defaultBusinessId?: string | null;
  platformRole: PlatformRole;
  fcmTokens: string[];
  marketingConsent: {
    emailOptIn: boolean;
    updatedAt: IsoTimestamp;
  };
  onboardingCompleted: boolean;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface BusinessEntitlements {
  planId: PlanTier;
  status: SubscriptionStatus;
  maxCustomers: number;
  maxMonthlyJobs: number;
  maxMonthlyQuotations: number;
  maxMonthlyInvoices: number;
  maxTechnicians: number;
  customBranding: boolean;
  advancedReminders: boolean;
  detailedReports: boolean;
  extendedBackup: boolean;
}

export interface BusinessUsage {
  periodKey: string; // YYYY-MM
  totalCustomers: number;
  monthlyJobs: number;
  monthlyQuotations: number;
  monthlyInvoices: number;
  activeTechnicians: number;
}

export interface Business {
  businessId: string;
  name: string;
  category: BusinessCategory;
  country: CountryCode;
  currency: CurrencyCode;
  timezone: string;
  email: string;
  phone: string;
  address: PostalAddress;
  servicesOffered: string[];
  defaultServiceCategories: string[];
  taxSettings: {
    taxLabel: 'GST' | 'Sales Tax';
    taxId?: string | null;
    defaultTaxRateBps: number; // 1800 = 18.00%
  };
  documentSettings: {
    quotationPrefix: string;
    nextQuotationSeq: number;
    invoicePrefix: string;
    nextInvoiceSeq: number;
    paymentTermsDays: number;
    footerNotes?: string | null;
    logoStoragePath?: string | null;
  };
  ownerUid: string;
  entitlements: BusinessEntitlements;
  usage: BusinessUsage;
  referralCode: string;
  referredByCode?: string | null;
  acquisitionSource: 'organic' | 'referral' | 'campaign' | 'direct';
  status: BusinessStatus;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface Membership {
  membershipId: string; // `${businessId}_${uid}`
  businessId: string;
  uid: string;
  email: string;
  displayName: string;
  role: BusinessRole;
  status: MembershipStatus;
  technicianId?: string | null;
  invitedByUid?: string | null;
  joinedAt?: IsoTimestamp | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface EquipmentProfile {
  id: string;
  type: string;
  brand: string;
  model?: string | null;
  serialNumber?: string | null;
  capacity?: string | null;
  installedDate?: IsoTimestamp | null;
}

export interface Customer {
  customerId: string;
  businessId: string;
  name: string;
  phone: string;
  alternatePhone?: string | null;
  email?: string | null;
  address: PostalAddress;
  customerType: CustomerType;
  equipmentProfiles: EquipmentProfile[];
  notes?: string | null;
  totalJobsCount: number;
  lastServiceAt?: IsoTimestamp | null;
  isArchived: boolean;
  createdByUid: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface Technician {
  technicianId: string;
  businessId: string;
  uid?: string | null;
  name: string;
  phone: string;
  email: string;
  skills: string[];
  availabilityStatus: TechnicianAvailability;
  activeJobsCount: number;
  completedJobsCount: number;
  isActive: boolean;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface JobChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface JobPhoto {
  storagePath: string;
  caption?: string | null;
  uploadedAt: IsoTimestamp;
  uploadedByUid: string;
}

export interface ServiceJob {
  jobId: string;
  businessId: string;
  jobNumber: string;
  customerId: string;
  customerNameSnapshot: string;
  customerPhoneSnapshot: string;
  serviceAddressSnapshot: string;
  title: string;
  serviceCategory: string;
  description: string;
  priority: JobPriority;
  status: JobStatus;
  assignedTechnicianId?: string | null;
  assignedTechnicianUid?: string | null;
  assignedTechnicianName?: string | null;
  scheduledStartAt: IsoTimestamp;
  scheduledEndAt?: IsoTimestamp | null;
  startedAt?: IsoTimestamp | null;
  completedAt?: IsoTimestamp | null;
  checklist: JobChecklistItem[];
  beforePhotos: JobPhoto[];
  afterPhotos: JobPhoto[];
  technicianNotes?: string | null;
  quotationId?: string | null;
  invoiceId?: string | null;
  createdByUid: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface DocumentLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPriceMinor: number;
  taxRateBps: number;
  lineTotalMinor: number;
}

export interface Quotation {
  quotationId: string;
  businessId: string;
  quotationNumber: string;
  customerId: string;
  customerNameSnapshot: string;
  jobId?: string | null;
  currency: CurrencyCode;
  lineItems: DocumentLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  grandTotalMinor: number;
  status: QuotationStatus;
  validUntil: IsoTimestamp;
  notes?: string | null;
  pdfStoragePath?: string | null;
  convertedInvoiceId?: string | null;
  createdByUid: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface Invoice {
  invoiceId: string;
  businessId: string;
  invoiceNumber: string;
  customerId: string;
  customerNameSnapshot: string;
  jobId?: string | null;
  quotationId?: string | null;
  currency: CurrencyCode;
  lineItems: DocumentLineItem[];
  subtotalMinor: number;
  discountMinor: number;
  taxTotalMinor: number;
  grandTotalMinor: number;
  amountPaidMinor: number;
  amountDueMinor: number;
  status: InvoiceStatus;
  issuedAt: IsoTimestamp;
  dueAt: IsoTimestamp;
  paidAt?: IsoTimestamp | null;
  notes?: string | null;
  pdfStoragePath?: string | null;
  createdByUid: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface CustomerPayment {
  paymentId: string;
  businessId: string;
  invoiceId: string;
  customerId: string;
  currency: CurrencyCode;
  amountMinor: number;
  method: CustomerPaymentMethod;
  referenceNumber?: string | null;
  notes?: string | null;
  paidAt: IsoTimestamp;
  recordedByUid: string;
  createdAt: IsoTimestamp;
}

export interface Reminder {
  reminderId: string;
  businessId: string;
  type: ReminderType;
  customerId?: string | null;
  jobId?: string | null;
  invoiceId?: string | null;
  assignedUid: string;
  title: string;
  message: string;
  dueAt: IsoTimestamp;
  channels: ReminderChannel[];
  status: ReminderStatus;
  sentAt?: IsoTimestamp | null;
  createdByUid: string;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface SubscriptionRecord {
  businessId: string;
  planId: PlanTier;
  billingInterval: BillingInterval;
  provider: PaymentProvider;
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  providerProductId?: string | null;
  country: CountryCode;
  currency: CurrencyCode;
  priceMinor: number;
  status: SubscriptionStatus;
  currentPeriodStart?: IsoTimestamp | null;
  currentPeriodEnd?: IsoTimestamp | null;
  trialEnd?: IsoTimestamp | null;
  gracePeriodEnd?: IsoTimestamp | null;
  cancelAtPeriodEnd: boolean;
  canceledAt?: IsoTimestamp | null;
  lastVerifiedAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface SubscriptionEvent {
  eventId: string;
  businessId: string;
  provider: Exclude<PaymentProvider, 'none'> | 'system';
  providerEventId: string;
  eventType: string;
  amountMinor: number;
  currency: CurrencyCode;
  status: 'processed' | 'ignored_duplicate' | 'failed';
  signatureVerified: boolean;
  payloadSummary: Record<string, string | number | boolean | null>;
  receivedAt: IsoTimestamp;
  processedAt: IsoTimestamp;
}

export interface AppNotification {
  notificationId: string;
  businessId: string;
  recipientUid: string;
  category: NotificationCategory;
  title: string;
  body: string;
  deepLink: string;
  isRead: boolean;
  readAt?: IsoTimestamp | null;
  pushDispatched: boolean;
  createdAt: IsoTimestamp;
}

export interface SupportMessage {
  id: string;
  sender: 'user' | 'ai_assistant' | 'support_agent';
  content: string;
  citations: string[];
  createdAt: IsoTimestamp;
}

export interface SupportConversation {
  conversationId: string;
  businessId: string;
  userUid: string;
  ticketNumber?: string | null;
  subject: string;
  category: SupportCategory;
  status: SupportStatus;
  priority: SupportPriority;
  escalatedReason?: string | null;
  messages: SupportMessage[];
  assignedAdminUid?: string | null;
  createdAt: IsoTimestamp;
  updatedAt: IsoTimestamp;
}

export interface AuditLog {
  logId: string;
  businessId?: string | null;
  actorUid: string;
  actorRole: BusinessRole | 'super_admin' | 'system';
  action: string;
  resourceType: string;
  resourceId: string;
  metadata: Record<string, unknown>;
  ipHash?: string | null;
  createdAt: IsoTimestamp;
}
