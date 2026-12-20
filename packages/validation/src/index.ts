import { z } from 'zod';

export const countryCodeSchema = z.enum(['IN', 'US']);
export const currencyCodeSchema = z.enum(['INR', 'USD']);

export const businessCategorySchema = z.enum([
  'hvac',
  'ac_repair',
  'hvac_install',
  'plumbing',
  'electrical',
  'solar',
  'appliance_repair',
  'water_purifier',
  'security_cctv',
  'pest_control',
  'elevator_lift',
  'telecom_it',
  'landscaping',
  'cleaning_facility',
  'general_maintenance',
  'other_field_service',
]);

export const postalAddressSchema = z.object({
  line1: z.string().trim().min(2).max(160),
  line2: z.string().trim().max(160).nullable().optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().min(4).max(16),
  country: countryCodeSchema,
});

export const onboardingPayloadSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name must be at least 2 characters').max(120),
  category: businessCategorySchema,
  country: countryCodeSchema,
  currency: currencyCodeSchema,
  timezone: z.string().trim().min(3).max(64),
  businessEmail: z.string().trim().email('Enter a valid business email'),
  contactNumber: z.string().trim().min(7, 'Enter a valid phone number').max(20),
  address: postalAddressSchema,
  technicianCount: z.number().int().min(1).max(200),
  servicesOffered: z.array(z.string().trim().min(2).max(60)).min(1, 'Select at least one service').max(20),
  quotationPrefix: z.string().trim().regex(/^[A-Z0-9-]{2,8}$/, 'Prefix must be 2–8 uppercase letters/numbers').default('QT'),
  invoicePrefix: z.string().trim().regex(/^[A-Z0-9-]{2,8}$/, 'Prefix must be 2–8 uppercase letters/numbers').default('INV'),
  referredByCode: z.string().trim().max(32).nullable().optional(),
});

export const customerInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  alternatePhone: z.string().trim().max(20).nullable().optional(),
  email: z.string().trim().email().nullable().optional().or(z.literal('')),
  customerType: z.enum(['residential', 'commercial']).default('residential'),
  address: postalAddressSchema,
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const serviceJobInputSchema = z.object({
  customerId: z.string().trim().min(1),
  title: z.string().trim().min(3).max(140),
  serviceCategory: z.string().trim().min(2).max(60),
  description: z.string().trim().max(2000).default(''),
  priority: z.enum(['low', 'normal', 'high', 'urgent']).default('normal'),
  assignedTechnicianId: z.string().trim().nullable().optional(),
  scheduledStartAt: z.string().datetime(),
  scheduledEndAt: z.string().datetime().nullable().optional(),
});

export const documentLineItemInputSchema = z.object({
  id: z.string().trim().min(1),
  description: z.string().trim().min(1).max(200),
  quantity: z.number().positive().max(10_000),
  unitPriceMinor: z.number().int().min(0).max(1_000_000_000),
  taxRateBps: z.number().int().min(0).max(5000), // 0% to 50%
});

export const quotationInputSchema = z.object({
  customerId: z.string().trim().min(1),
  jobId: z.string().trim().nullable().optional(),
  currency: currencyCodeSchema,
  lineItems: z.array(documentLineItemInputSchema).min(1).max(100),
  discountMinor: z.number().int().min(0).default(0),
  validUntil: z.string().datetime(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const invoiceInputSchema = z.object({
  customerId: z.string().trim().min(1),
  jobId: z.string().trim().nullable().optional(),
  quotationId: z.string().trim().nullable().optional(),
  currency: currencyCodeSchema,
  lineItems: z.array(documentLineItemInputSchema).min(1).max(100),
  discountMinor: z.number().int().min(0).default(0),
  dueAt: z.string().datetime(),
  notes: z.string().trim().max(1000).nullable().optional(),
});

export const recordPaymentInputSchema = z.object({
  invoiceId: z.string().trim().min(1),
  amountMinor: z.number().int().positive(),
  method: z.enum(['cash', 'upi', 'bank_transfer', 'card', 'check', 'other']),
  referenceNumber: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  paidAt: z.string().datetime(),
});

export const supportMessageInputSchema = z.object({
  conversationId: z.string().trim().nullable().optional(),
  subject: z.string().trim().min(3).max(120).optional(),
  message: z.string().trim().min(2).max(2000),
});

export type OnboardingPayload = z.infer<typeof onboardingPayloadSchema>;
export type CustomerInput = z.infer<typeof customerInputSchema>;
export type ServiceJobInput = z.infer<typeof serviceJobInputSchema>;
export type QuotationInput = z.infer<typeof quotationInputSchema>;
export type InvoiceInput = z.infer<typeof invoiceInputSchema>;
export type RecordPaymentInput = z.infer<typeof recordPaymentInputSchema>;
export type SupportMessageInput = z.infer<typeof supportMessageInputSchema>;
