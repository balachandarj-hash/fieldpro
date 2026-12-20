import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { retrieveRelevantKbArticles } from './knowledge_base.js';
import { buildGroundedGeminiPrompt, classifySupportEscalation } from './support_assistant.js';
import {
  EMAIL_TEMPLATE_CATALOG,
  canSendEmail,
  createMarketingDraftForHumanReview,
  generateUnsubscribeToken,
  renderEmailTemplateHtml,
  verifyUnsubscribeToken,
  type EmailTemplateId,
} from '../marketing/email_service.js';

describe('@fieldpro/functions Phase 7 AI support & marketing automation', () => {
  it('retrieves relevant grounded KB articles and injects non-hallucination instructions', () => {
    const articles = retrieveRelevantKbArticles('How do I convert a GST quotation into a PDF invoice?');
    expect(articles.some((a) => a.id === 'KB-03')).toBe(true);

    const prompt = buildGroundedGeminiPrompt({
      userMessage: 'How do I convert a quotation to an invoice?',
      kbArticles: articles,
      planId: 'free',
      country: 'IN',
      role: 'business_owner',
    });
    expect(prompt).toContain('NEVER invent features');
    expect(prompt).toContain('[KB-03]');
  });

  it('escalates all 5 mandatory support categories with correct priority', () => {
    expect(classifySupportEscalation('My account was hacked and unauthorized access happened')).toMatchObject({
      shouldEscalate: true,
      category: 'security_incident',
      priority: 'critical',
    });
    expect(classifySupportEscalation('I need to transfer ownership due to an account ownership dispute')).toMatchObject({
      shouldEscalate: true,
      category: 'account_ownership',
      priority: 'high',
    });
    expect(classifySupportEscalation('Please give me a refund for this month')).toMatchObject({
      shouldEscalate: true,
      category: 'refund',
      priority: 'high',
    });
    expect(classifySupportEscalation('I was charged twice on my card (billing dispute)')).toMatchObject({
      shouldEscalate: true,
      category: 'billing_dispute',
      priority: 'high',
    });
    expect(classifySupportEscalation('Still not working', 3)).toMatchObject({
      shouldEscalate: true,
      category: 'technical_issue',
      priority: 'normal',
    });
    expect(classifySupportEscalation('How do I add a new customer?')).toMatchObject({
      shouldEscalate: false,
      category: 'how_to',
    });
  });

  it('renders all 10 email templates safely with XSS escaping and enforces marketing opt-in consent', () => {
    const templatesDir = path.resolve(process.cwd(), '../../automation/email_templates');
    const allIds = Object.keys(EMAIL_TEMPLATE_CATALOG) as EmailTemplateId[];
    expect(allIds).toHaveLength(10);

    for (const id of allIds) {
      const rendered = renderEmailTemplateHtml(
        id,
        {
          ownerName: '<script>alert(1)</script>Ravi',
          businessName: 'CoolAir HVAC',
          country: 'IN',
          currency: 'INR',
          appUrl: 'https://fieldpro.app',
          verificationUrl: 'https://fieldpro.app/verify',
          unsubscribeUrl: 'https://fieldpro.app/unsubscribe?token=abc',
          quotationNumber: 'QT-0001',
          formattedTotal: '₹4,720',
          usagePercent: '80',
          resourceLabel: 'customers',
          currentUsage: '20',
          quotaLimit: '25',
          proPriceFormatted: '₹299',
          formattedAmount: '₹299',
          providerLabel: 'Razorpay',
          renewalDate: '2027-01-20',
          graceEndDate: '2026-12-23',
          periodEndDate: '2027-01-20',
        },
        templatesDir,
      );
      expect(rendered.html).not.toContain('<script>');
      expect(rendered.html).toContain('&lt;script&gt;');
    }

    // Transactional emails send regardless of marketing opt-out; marketing emails respect opt-out
    expect(canSendEmail('07_payment_confirmation', false)).toBe(true);
    expect(canSendEmail('09_payment_failure', false)).toBe(true);
    expect(canSendEmail('06_premium_upgrade_offer', false)).toBe(false);
    expect(canSendEmail('06_premium_upgrade_offer', true)).toBe(true);
  });

  it('signs and verifies one-click unsubscribe tokens and blocks auto-publishing AI marketing drafts', () => {
    const secret = 'unsub_secret_test';
    const token = generateUnsubscribeToken('uid_123', secret);
    expect(verifyUnsubscribeToken(token, secret)).toBe('uid_123');
    expect(verifyUnsubscribeToken(`${token}x`, secret)).toBeNull();

    const draft = createMarketingDraftForHumanReview({
      campaignType: 'upgrade_email',
      title: 'Summer AC Rush Upgrade Promo',
      bodyMarkdown: 'Upgrade before peak summer demand.',
    });
    expect(draft.status).toBe('draft_pending_review');
    expect(draft.autoPublishAllowed).toBe(false);
  });
});
