import React from 'react';
import { ModuleScaffold } from '@/components/ModuleScaffold';

export default function SupportPage() {
  return (
    <ModuleScaffold
      title="Help & AI Support"
      subtitle="Get instant answers grounded in FieldPro documentation or open an escalated support ticket."
      phaseTarget="Phase 7"
      primaryActionLabel="Start AI Support Chat"
      firestoreCollection="support_conversations/{conversationId}"
      capabilities={[
        'Server-side Gemini API assistant grounded exclusively in verified FieldPro guides',
        'Automatic escalation for billing disputes, refunds, security incidents, and ownership issues',
        'Tracked support ticket numbers (SUP-YYYY-NNNN) with live status updates',
        'Zero client-side AI API key exposure (Secret Manager protected)',
      ]}
    />
  );
}
