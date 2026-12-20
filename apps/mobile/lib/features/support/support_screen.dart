import 'package:material_ui/material_ui.dart';
import '../../core/theme/fieldpro_theme.dart';

class SupportKbEntry {
  const SupportKbEntry({
    required this.id,
    required this.title,
    required this.guidance,
  });

  final String id;
  final String title;
  final String guidance;

  static const List<SupportKbEntry> verifiedGuides = [
    SupportKbEntry(
      id: 'KB-01',
      title: 'Adding Customers & AC Units',
      guidance:
          'Open Customers -> tap Add Customer. Free plan supports up to 25 active customers; Pro unlocks unlimited customers.',
    ),
    SupportKbEntry(
      id: 'KB-02',
      title: 'Offline Service Jobs & Before/After Photos',
      guidance:
          'Capture up to 5 Before and 5 After photos per job even without signal. Open Notifications -> Offline Sync Queue -> Sync Now once back online.',
    ),
    SupportKbEntry(
      id: 'KB-03',
      title: 'PDF Quotations & Tax Invoices',
      guidance:
          'Create itemized quotes with automatic India GST or US Sales Tax, approve them, convert to an invoice in one tap, and generate A4 PDFs.',
    ),
    SupportKbEntry(
      id: 'KB-05',
      title: 'Subscriptions & Billing Escalation',
      guidance:
          'Manage Android subscriptions via Google Play Billing. Billing disputes, refunds, security incidents, and ownership issues escalate directly to human support.',
    ),
  ];
}

class SupportScreen extends StatelessWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Help & AI Support')),
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Card(
            child: ListTile(
              leading: Icon(Icons.smart_toy_outlined, color: FieldProColors.primary),
              title: Text(
                'Grounded Gemini AI Assistant',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                'Answers strictly from verified FieldPro guides. Billing disputes, refunds, and security incidents escalate automatically to tracked human support tickets.',
              ),
              isThreeLine: true,
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Verified Product Guides',
            style: TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
          ),
          const SizedBox(height: 8),
          ...SupportKbEntry.verifiedGuides.map(
            (g) => Card(
              margin: const EdgeInsets.only(bottom: 10),
              child: ExpansionTile(
                title: Text('${g.id}: ${g.title}', style: const TextStyle(fontWeight: FontWeight.w600)),
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    child: Text(g.guidance, style: const TextStyle(color: FieldProColors.muted)),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
