'use client';

import {
  collection,
  doc,
  onSnapshot,
  query,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import type { SupportCategory, SupportPriority, SupportStatus } from '@fieldpro/shared-models';
import {
  OperationType,
  getFirebaseApp,
  getFirebaseDb,
  handleFirestoreError,
} from './firebase';

export interface SupportThreadMeta {
  conversationId: string;
  businessId: string;
  userUid: string;
  ticketNumber?: string | null;
  subject: string;
  category: SupportCategory;
  status: SupportStatus;
  priority: SupportPriority;
  escalatedReason?: string | null;
  assignedAdminUid?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SupportThreadMessage {
  messageId: string;
  authorUid: string;
  sender: 'user' | 'ai_assistant' | 'support_agent';
  content: string;
  citations: string[];
  createdAt: string;
}

function makeId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}_${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export function subscribeSupportConversations(
  businessId: string,
  userUid: string,
  isManager: boolean,
  onData: (threads: SupportThreadMeta[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = isManager
    ? query(collection(db, 'support_conversations'), where('businessId', '==', businessId))
    : query(
        collection(db, 'support_conversations'),
        where('businessId', '==', businessId),
        where('userUid', '==', userUid),
      );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SupportThreadMeta)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

export function subscribeSupportMessages(
  conversationId: string,
  onData: (messages: SupportThreadMessage[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    collection(db, 'support_conversations', conversationId, 'messages'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as SupportThreadMessage)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      onData(list);
    },
    (err) => onError?.(err),
  );
}

/**
 * Calls the server-side Gemini AI Support Cloud Function (`askSupportAssistant`)
 * so GEMINI_API_KEY stays strictly in Google Cloud Secret Manager.
 */
export async function askGeminiSupportAssistant(params: {
  businessId: string;
  conversationId?: string | null;
  subject?: string;
  message: string;
}): Promise<{
  conversationId: string;
  ticketNumber: string | null;
  status: string;
  escalated: boolean;
  reply: string;
  citations: string[];
}> {
  const functions = getFunctions(getFirebaseApp(), 'us-east1');
  const callable = httpsCallable<
    { businessId: string; conversationId?: string | null; subject?: string; message: string },
    {
      conversationId: string;
      ticketNumber: string | null;
      status: string;
      escalated: boolean;
      reply: string;
      citations: string[];
    }
  >(functions, 'askSupportAssistant');
  const res = await callable(params);
  return res.data;
}

/**
 * Creates a tracked tenant-scoped support conversation & initial user message directly in Firestore
 * following strict firestore.rules invariants (never setting admin/escalation fields client-side).
 */
export async function createSupportThreadDirect(params: {
  businessId: string;
  userUid: string;
  subject: string;
  category: SupportCategory;
  initialMessage: string;
}): Promise<string> {
  const db = getFirebaseDb();
  const nowIso = new Date().toISOString();
  const convId = makeId('sup');
  const msgId = makeId('msg');

  const meta: SupportThreadMeta = {
    conversationId: convId,
    businessId: params.businessId,
    userUid: params.userUid,
    ticketNumber: null,
    subject: params.subject.trim().slice(0, 140),
    category: params.category,
    status: 'ai_active',
    priority: 'normal',
    escalatedReason: null,
    assignedAdminUid: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const msg: SupportThreadMessage = {
    messageId: msgId,
    authorUid: params.userUid,
    sender: 'user',
    content: params.initialMessage.trim().slice(0, 4000),
    citations: [],
    createdAt: nowIso,
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'support_conversations', convId), meta);
    batch.set(doc(db, 'support_conversations', convId, 'messages', msgId), msg);
    await batch.commit();
    return convId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `support_conversations/${convId}`);
  }
}
