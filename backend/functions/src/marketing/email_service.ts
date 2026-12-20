import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type EmailTemplateId =
  | '01_welcome'
  | '02_email_verification'
  | '03_first_login_instructions'
  | '04_first_quotation_success'
  | '05_free_plan_usage_warning'
  | '06_premium_upgrade_offer'
  | '07_payment_confirmation'
  | '08_subscription_renewal'
  | '09_payment_failure'
  | '10_subscription_cancellation';

export type EmailCategory = 'transactional' | 'marketing';

export interface EmailTemplateMeta {
  id: EmailTemplateId;
  subject: string;
  category: EmailCategory;
  fileName: string;
}

export const EMAIL_TEMPLATE_CATALOG: Record<EmailTemplateId, EmailTemplateMeta> = {
  '01_welcome': {
    id: '01_welcome',
    subject: 'Welcome to FieldPro — Your workspace is ready',
    category: 'transactional',
    fileName: '01_welcome.html',
  },
  '02_email_verification': {
    id: '02_email_verification',
    subject: 'Verify your FieldPro email address',
    category: 'transactional',
    fileName: '02_email_verification.html',
  },
  '03_first_login_instructions': {
    id: '03_first_login_instructions',
    subject: 'Your 5-minute FieldPro quick start guide',
    category: 'marketing',
    fileName: '03_first_login_instructions.html',
  },
  '04_first_quotation_success': {
    id: '04_first_quotation_success',
    subject: 'Great work — your first FieldPro quotation is ready!',
    category: 'marketing',
    fileName: '04_first_quotation_success.html',
  },
  '05_free_plan_usage_warning': {
    id: '05_free_plan_usage_warning',
    subject: 'Heads up: You are approaching your Free Plan limit',
    category: 'transactional',
    fileName: '05_free_plan_usage_warning.html',
  },
  '06_premium_upgrade_offer': {
    id: '06_premium_upgrade_offer',
    subject: 'Unlock unlimited jobs, custom branding & team seats on Pro',
    category: 'marketing',
    fileName: '06_premium_upgrade_offer.html',
  },
  '07_payment_confirmation': {
    id: '07_payment_confirmation',
    subject: 'Payment confirmed — FieldPro Pro is active',
    category: 'transactional',
    fileName: '07_payment_confirmation.html',
  },
  '08_subscription_renewal': {
    id: '08_subscription_renewal',
    subject: 'Upcoming FieldPro Pro subscription renewal',
    category: 'transactional',
    fileName: '08_subscription_renewal.html',
  },
  '09_payment_failure': {
    id: '09_payment_failure',
    subject: 'Action required: FieldPro renewal payment failed',
    category: 'transactional',
    fileName: '09_payment_failure.html',
  },
  '10_subscription_cancellation': {
    id: '10_subscription_cancellation',
    subject: 'FieldPro Pro subscription cancellation confirmed',
    category: 'transactional',
    fileName: '10_subscription_cancellation.html',
  },
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function canSendEmail(templateId: EmailTemplateId, marketingEmailOptIn: boolean): boolean {
  const meta = EMAIL_TEMPLATE_CATALOG[templateId];
  if (meta.category === 'transactional') return true;
  return marketingEmailOptIn === true;
}

export function renderEmailTemplateHtml(
  templateId: EmailTemplateId,
  variables: Record<string, string>,
  templatesDir?: string,
): { subject: string; html: string; category: EmailCategory } {
  const meta = EMAIL_TEMPLATE_CATALOG[templateId];
  const dir =
    templatesDir ?? path.resolve(process.cwd(), '../../automation/email_templates');
  const fullPath = path.join(dir, meta.fileName);
  const rawHtml = fs.readFileSync(fullPath, 'utf8');

  const html = rawHtml.replace(/\{\{(\w+)\}\}/g, (_match, key: string) => {
    const val = variables[key] ?? '';
    return escapeHtml(val);
  });

  return {
    subject: meta.subject,
    html,
    category: meta.category,
  };
}

/**
 * Generates a signed one-click unsubscribe token for CAN-SPAM / India DPDP compliance.
 */
export function generateUnsubscribeToken(uid: string, secret: string): string {
  const sig = crypto.createHmac('sha256', secret).update(uid).digest('hex');
  return `${uid}.${sig}`;
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [uid, receivedHex] = parts;
  if (!uid || !receivedHex) return null;
  const expectedHex = crypto.createHmac('sha256', secret).update(uid).digest('hex');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const receivedBuf = Buffer.from(receivedHex, 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return null;
  if (!crypto.timingSafeEqual(expectedBuf, receivedBuf)) return null;
  return uid;
}

export interface MarketingCampaignDraft {
  draftId: string;
  campaignType: 'seo_page' | 'upgrade_email' | 'referral_campaign' | 'feedback_request';
  title: string;
  bodyMarkdown: string;
  status: 'draft_pending_review';
  autoPublishAllowed: false;
  createdAt: string;
}

/**
 * Enforces Section 12 governance: AI-generated marketing content is NEVER auto-published;
 * it always enters `draft_pending_review` awaiting explicit human owner approval.
 */
export function createMarketingDraftForHumanReview(params: {
  campaignType: MarketingCampaignDraft['campaignType'];
  title: string;
  bodyMarkdown: string;
}): MarketingCampaignDraft {
  return {
    draftId: `mkt_${crypto.randomBytes(6).toString('hex')}`,
    campaignType: params.campaignType,
    title: params.title.trim().slice(0, 140),
    bodyMarkdown: params.bodyMarkdown.trim().slice(0, 8000),
    status: 'draft_pending_review',
    autoPublishAllowed: false,
    createdAt: new Date().toISOString(),
  };
}
