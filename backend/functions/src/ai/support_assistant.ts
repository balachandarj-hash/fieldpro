import crypto from 'node:crypto';
import type { SupportCategory, SupportPriority } from '@fieldpro/shared-models';
import { getAdminDb } from '../config.js';
import { retrieveRelevantKbArticles, type HelpKbArticle } from './knowledge_base.js';

export interface EscalationDecision {
  shouldEscalate: boolean;
  category: SupportCategory;
  priority: SupportPriority;
  reason: string | null;
}

const SECURITY_PATTERNS = [
  /hacked/i,
  /unauthorized access/i,
  /data breach/i,
  /security (bug|incident|vulnerability)/i,
  /compromised/i,
  /someone else.*logged in/i,
];

const OWNERSHIP_PATTERNS = [
  /account ownership/i,
  /transfer ownership/i,
  /lost owner/i,
  /stolen account/i,
  /disputed owner/i,
  /change business owner/i,
];

const REFUND_PATTERNS = [
  /\brefund\b/i,
  /money back/i,
  /chargeback/i,
  /reverse (my )?charge/i,
];

const BILLING_DISPUTE_PATTERNS = [
  /double charg/i,
  /charged twice/i,
  /billing dispute/i,
  /wrong amount/i,
  /paid.*not (activated|upgraded|unlocked)/i,
  /unrecognized charge/i,
];

const HUMAN_REQUEST_PATTERNS = [
  /talk to (a )?human/i,
  /human support/i,
  /escalate/i,
  /speak to agent/i,
  /app crashes?/i,
  /keeps crashing/i,
];

/**
 * Deterministic escalation classifier enforcing Section 11 mandatory escalation workflows.
 */
export function classifySupportEscalation(
  message: string,
  priorAiTurns = 0,
): EscalationDecision {
  if (SECURITY_PATTERNS.some((rx) => rx.test(message))) {
    return {
      shouldEscalate: true,
      category: 'security_incident',
      priority: 'critical',
      reason: 'Potential security incident reported by user.',
    };
  }
  if (OWNERSHIP_PATTERNS.some((rx) => rx.test(message))) {
    return {
      shouldEscalate: true,
      category: 'account_ownership',
      priority: 'high',
      reason: 'Account or business ownership dispute requires human verification.',
    };
  }
  if (REFUND_PATTERNS.some((rx) => rx.test(message))) {
    return {
      shouldEscalate: true,
      category: 'refund',
      priority: 'high',
      reason: 'Refund request requires human billing review.',
    };
  }
  if (BILLING_DISPUTE_PATTERNS.some((rx) => rx.test(message))) {
    return {
      shouldEscalate: true,
      category: 'billing_dispute',
      priority: 'high',
      reason: 'Billing discrepancy or payment activation dispute requires billing review.',
    };
  }
  if (HUMAN_REQUEST_PATTERNS.some((rx) => rx.test(message)) || priorAiTurns >= 3) {
    return {
      shouldEscalate: true,
      category: 'technical_issue',
      priority: 'normal',
      reason:
        priorAiTurns >= 3
          ? 'Unresolved issue after multiple AI turns; escalated to human support.'
          : 'User requested human support or reported a technical crash.',
    };
  }

  return {
    shouldEscalate: false,
    category: 'how_to',
    priority: 'normal',
    reason: null,
  };
}

export function buildGroundedGeminiPrompt(params: {
  userMessage: string;
  kbArticles: HelpKbArticle[];
  planId: string;
  country: string;
  role: string;
}): string {
  const kbBlock = params.kbArticles
    .map((a) => `[${a.id}] ${a.title}:\n${a.content}`)
    .join('\n\n');

  return [
    'You are the official FieldPro SaaS Support Assistant.',
    'STRICT RULES:',
    '1. Answer ONLY using the verified FieldPro Knowledge Base articles provided below.',
    '2. NEVER invent features, settings, discounts, or refund promises not stated in the Knowledge Base.',
    '3. Keep answers clear, step-by-step, and concise for non-technical field service technicians and owners.',
    '4. Always cite the KB ID(s) used (e.g., [KB-03]).',
    '5. If the question cannot be answered from the Knowledge Base, state that clearly and recommend escalating to human support.',
    '',
    `Caller Context: Plan=${params.planId}, Country=${params.country}, Role=${params.role}`,
    '',
    'VERIFIED KNOWLEDGE BASE:',
    kbBlock,
    '',
    `User Question: ${params.userMessage}`,
  ].join('\n');
}

export async function generateGroundedAiReply(params: {
  userMessage: string;
  kbArticles: HelpKbArticle[];
  planId: string;
  country: string;
  role: string;
  geminiApiKey?: string;
}): Promise<{ reply: string; citations: string[]; usedGemini: boolean }> {
  const citations = params.kbArticles.map((a) => `${a.id}: ${a.title}`);

  if (params.geminiApiKey && params.geminiApiKey.trim().length > 0) {
    const prompt = buildGroundedGeminiPrompt({
      userMessage: params.userMessage,
      kbArticles: params.kbArticles,
      planId: params.planId,
      country: params.country,
      role: params.role,
    });

    const url =
      'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.geminiApiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 450,
        },
      }),
    });

    if (response.ok) {
      const json = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) {
        return { reply: text, citations, usedGemini: true };
      }
    }
  }

  // Deterministic grounded KB fallback if Gemini API key is not configured in dev
  const summary = params.kbArticles.map((a) => `• [${a.id}] ${a.title}: ${a.content}`).join('\n');
  return {
    reply: `Here is the verified FieldPro guidance for your question:\n\n${summary}\n\nNeed a human specialist? Click "Escalate to Support Ticket" anytime.`,
    citations,
    usedGemini: false,
  };
}

export async function processSupportAssistantTurn(params: {
  businessId: string;
  userUid: string;
  conversationId?: string | null;
  subject?: string;
  message: string;
  planId: string;
  country: string;
  role: string;
  geminiApiKey?: string;
}): Promise<{
  conversationId: string;
  ticketNumber: string | null;
  status: string;
  escalated: boolean;
  reply: string;
  citations: string[];
}> {
  const db = getAdminDb();
  const nowIso = new Date().toISOString();
  const convId = params.conversationId || `sup_${crypto.randomBytes(6).toString('hex')}`;
  const convRef = db.collection('support_conversations').doc(convId);
  const existingSnap = await convRef.get();

  let priorAiTurns = 0;
  if (existingSnap.exists) {
    const existingData = existingSnap.data()!;
    if (existingData.businessId !== params.businessId || existingData.userUid !== params.userUid) {
      throw new Error('PERMISSION_DENIED: Cannot access another user or business conversation.');
    }
    const prevMsgs = await convRef.collection('messages').where('sender', '==', 'ai_assistant').get();
    priorAiTurns = prevMsgs.size;
  }

  const escalation = classifySupportEscalation(params.message, priorAiTurns);
  const kbArticles = retrieveRelevantKbArticles(params.message);
  const ticketNumber = escalation.shouldEscalate
    ? `SUP-${new Date().getUTCFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    : (existingSnap.data()?.ticketNumber as string | null | undefined) ?? null;

  const userMsgId = `msg_${crypto.randomBytes(6).toString('hex')}`;
  const aiMsgId = `msg_${crypto.randomBytes(6).toString('hex')}`;

  let reply: string;
  let citations: string[] = [];

  if (escalation.shouldEscalate) {
    reply =
      `I have escalated this to a FieldPro human support specialist under ticket ${ticketNumber} ` +
      `(Category: ${escalation.category.replace('_', ' ')}, Priority: ${escalation.priority.toUpperCase()}). ` +
      `Reason: ${escalation.reason} You can track status updates right here in Help & Support.`;
  } else {
    const aiRes = await generateGroundedAiReply({
      userMessage: params.message,
      kbArticles,
      planId: params.planId,
      country: params.country,
      role: params.role,
      geminiApiKey: params.geminiApiKey,
    });
    reply = aiRes.reply;
    citations = aiRes.citations.slice(0, 5);
  }

  const nextStatus = escalation.shouldEscalate
    ? 'escalated_open'
    : (existingSnap.data()?.status as string | undefined) ?? 'ai_active';

  const batch = db.batch();
  if (!existingSnap.exists) {
    batch.set(convRef, {
      conversationId: convId,
      businessId: params.businessId,
      userUid: params.userUid,
      ticketNumber,
      subject: (params.subject?.trim() || params.message.trim()).slice(0, 140),
      category: escalation.category,
      status: nextStatus,
      priority: escalation.priority,
      escalatedReason: escalation.reason,
      assignedAdminUid: null,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } else {
    batch.update(convRef, {
      category: escalation.shouldEscalate ? escalation.category : existingSnap.data()!.category,
      status: nextStatus,
      priority: escalation.shouldEscalate ? escalation.priority : existingSnap.data()!.priority,
      ticketNumber,
      escalatedReason: escalation.reason ?? existingSnap.data()!.escalatedReason ?? null,
      updatedAt: nowIso,
    });
  }

  batch.set(convRef.collection('messages').doc(userMsgId), {
    messageId: userMsgId,
    authorUid: params.userUid,
    sender: 'user',
    content: params.message.slice(0, 4000),
    citations: [],
    createdAt: nowIso,
  });

  batch.set(convRef.collection('messages').doc(aiMsgId), {
    messageId: aiMsgId,
    authorUid: 'fieldpro_ai_assistant',
    sender: 'ai_assistant',
    content: reply.slice(0, 4000),
    citations,
    createdAt: new Date(Date.now() + 10).toISOString(),
  });

  if (escalation.shouldEscalate) {
    const auditId = `aud_${crypto.randomBytes(8).toString('hex')}`;
    batch.set(db.collection('audit_logs').doc(auditId), {
      logId: auditId,
      businessId: params.businessId,
      actorUid: params.userUid,
      actorRole: params.role,
      action: 'support.escalated',
      resourceType: 'support_conversation',
      resourceId: convId,
      metadata: {
        ticketNumber,
        category: escalation.category,
        priority: escalation.priority,
      },
      ipHash: null,
      createdAt: nowIso,
    });
  }

  await batch.commit();
  return {
    conversationId: convId,
    ticketNumber,
    status: nextStatus,
    escalated: escalation.shouldEscalate,
    reply,
    citations,
  };
}
