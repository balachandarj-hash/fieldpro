import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/models/domain_models.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/rules/business_rules.dart';
import '../../core/theme/fieldpro_theme.dart';
import '../sync/offline_sync_service.dart';
import 'fsm_state.dart';
import 'pdf_document_builder.dart';

class CustomersScreen extends ConsumerWidget {
  const CustomersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fsm = ref.watch(fsmWorkspaceProvider);
    final prefs = ref.watch(appPreferencesProvider);

    return Scaffold(
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Customers (${fsm.customers.length} / 25)',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          if (fsm.customers.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('No customers yet. Tap + to add your first customer.'),
              ),
            )
          else
            ...fsm.customers.map(
              (c) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  title: Text(c.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    '${c.phone} • ${c.addressLine}, ${c.city}'
                    '${c.equipmentSummary != null ? '\nUnit: ${c.equipmentSummary}' : ''}',
                  ),
                  isThreeLine: c.equipmentSummary != null,
                  trailing: Chip(label: Text(c.customerType)),
                ),
              ),
            ),
        ],
      ),
      floatingActionButton: prefs.isOwnerOrAdmin
          ? FloatingActionButton.extended(
              onPressed: () => _showAddCustomerDialog(context, ref),
              icon: const Icon(Icons.person_add),
              label: const Text('Add Customer'),
            )
          : null,
    );
  }

  void _showAddCustomerDialog(BuildContext context, WidgetRef ref) {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final addrCtrl = TextEditingController();
    final cityCtrl = TextEditingController();
    final unitCtrl = TextEditingController();

    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Customer'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Name')),
              TextField(controller: phoneCtrl, decoration: const InputDecoration(labelText: 'Phone')),
              TextField(controller: addrCtrl, decoration: const InputDecoration(labelText: 'Address')),
              TextField(controller: cityCtrl, decoration: const InputDecoration(labelText: 'City')),
              TextField(
                controller: unitCtrl,
                decoration: const InputDecoration(labelText: 'Equipment / Asset (optional)'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              if (nameCtrl.text.trim().isEmpty || phoneCtrl.text.trim().isEmpty) return;
              ref.read(fsmWorkspaceProvider.notifier).addCustomer(
                    name: nameCtrl.text,
                    phone: phoneCtrl.text,
                    addressLine: addrCtrl.text.isEmpty ? 'Service Site' : addrCtrl.text,
                    city: cityCtrl.text.isEmpty ? 'Local' : cityCtrl.text,
                    customerType: 'residential',
                    equipmentSummary: unitCtrl.text,
                  );
              Navigator.pop(ctx);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
  }
}

class JobsScreen extends ConsumerWidget {
  const JobsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fsm = ref.watch(fsmWorkspaceProvider);
    final prefs = ref.watch(appPreferencesProvider);
    final syncState = ref.watch(syncAndNotificationsProvider);

    return Scaffold(
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Service Jobs (${fsm.jobs.length})',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          if (fsm.jobs.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('No jobs scheduled yet. Add a customer first, then create a service job.'),
              ),
            )
          else
            ...fsm.jobs.map((job) {
              final nextStatus = switch (job.status) {
                JobStatus.scheduled => JobStatus.enRoute,
                JobStatus.enRoute => JobStatus.inProgress,
                JobStatus.inProgress => JobStatus.completed,
                _ => null,
              };
              final beforeCount = syncState.photoCountForJob(job.jobId, 'before');
              final afterCount = syncState.photoCountForJob(job.jobId, 'after');

              return Card(
                margin: const EdgeInsets.only(bottom: 12),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            '${job.jobNumber} • ${job.serviceCategory}',
                            style: const TextStyle(fontSize: 12, color: FieldProColors.muted),
                          ),
                          Chip(label: Text(job.status.name)),
                        ],
                      ),
                      Text(job.title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16)),
                      Text(
                        '${job.customerName} • ${job.serviceAddress}',
                        style: const TextStyle(fontSize: 12, color: FieldProColors.muted),
                      ),
                      const SizedBox(height: 8),
                      ...job.checklist.map(
                        (item) => CheckboxListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          value: item.completed,
                          title: Text(item.label, style: const TextStyle(fontSize: 13)),
                          onChanged: (_) => ref
                              .read(fsmWorkspaceProvider.notifier)
                              .toggleJobChecklist(job.jobId, item.id),
                        ),
                      ),
                      const Divider(),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () {
                              ref.read(syncAndNotificationsProvider.notifier).enqueueJobPhoto(
                                    businessId: 'active_biz',
                                    jobId: job.jobId,
                                    phase: 'before',
                                    isOffline: prefs.isOfflineSimulated,
                                  );
                            },
                            icon: const Icon(Icons.camera_alt_outlined, size: 16),
                            label: Text('Before ($beforeCount/5)'),
                          ),
                          OutlinedButton.icon(
                            onPressed: () {
                              ref.read(syncAndNotificationsProvider.notifier).enqueueJobPhoto(
                                    businessId: 'active_biz',
                                    jobId: job.jobId,
                                    phase: 'after',
                                    isOffline: prefs.isOfflineSimulated,
                                  );
                            },
                            icon: const Icon(Icons.camera_alt_outlined, size: 16),
                            label: Text('After ($afterCount/5)'),
                          ),
                          if (nextStatus != null)
                            FilledButton(
                              onPressed: () => ref
                                  .read(fsmWorkspaceProvider.notifier)
                                  .advanceJobStatus(job.jobId, nextStatus),
                              child: Text('Mark ${nextStatus.name}'),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
        ],
      ),
      floatingActionButton: prefs.isOwnerOrAdmin && fsm.customers.isNotEmpty
          ? FloatingActionButton.extended(
              onPressed: () => _showCreateJobDialog(context, ref, fsm.customers.first),
              icon: const Icon(Icons.add_task),
              label: const Text('New Job'),
            )
          : null,
    );
  }

  void _showCreateJobDialog(BuildContext context, WidgetRef ref, CustomerRecord defaultCustomer) {
    final titleCtrl = TextEditingController(text: 'On-Site Service & Inspection');
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Schedule Service Job'),
        content: TextField(
          controller: titleCtrl,
          decoration: InputDecoration(
            labelText: 'Job Title (Customer: ${defaultCustomer.name})',
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('Cancel')),
          FilledButton(
            onPressed: () {
              ref.read(fsmWorkspaceProvider.notifier).addJob(
                    customer: defaultCustomer,
                    title: titleCtrl.text,
                    category: 'Repair',
                  );
              Navigator.pop(ctx);
            },
            child: const Text('Create'),
          ),
        ],
      ),
    );
  }
}

class QuotationsScreen extends ConsumerWidget {
  const QuotationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fsm = ref.watch(fsmWorkspaceProvider);
    final prefs = ref.watch(appPreferencesProvider);

    return Scaffold(
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Quotations (${fsm.quotations.length})',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          if (fsm.quotations.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('No quotations yet. Create an itemized quote with GST / Sales Tax.'),
              ),
            )
          else
            ...fsm.quotations.map(
              (q) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(q.quotationNumber, style: const TextStyle(fontWeight: FontWeight.w700)),
                          Text(
                            formatMoney(q.totals.grandTotalMinor, q.currency),
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                          ),
                        ],
                      ),
                      Text('${q.customerName} • Status: ${q.status.name}'),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () async {
                              final bytes = await buildFieldProDocumentPdf(
                                documentKind: 'QUOTATION',
                                businessName: 'FieldPro Service',
                                documentNumber: q.quotationNumber,
                                customerName: q.customerName,
                                currency: q.currency,
                                lineItems: q.lineItems,
                                totals: q.totals,
                              );
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text('PDF ready (${bytes.length} bytes)')),
                                );
                              }
                            },
                            icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                            label: const Text('PDF'),
                          ),
                          if (q.status == QuotationStatus.draft)
                            FilledButton(
                              onPressed: () => ref
                                  .read(fsmWorkspaceProvider.notifier)
                                  .approveQuotation(q.quotationId),
                              child: const Text('Approve'),
                            ),
                          if (q.status == QuotationStatus.approved)
                            FilledButton(
                              onPressed: () => ref
                                  .read(fsmWorkspaceProvider.notifier)
                                  .convertQuotationToInvoice(q.quotationId),
                              child: const Text('Convert to Invoice'),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
      floatingActionButton: fsm.customers.isNotEmpty
          ? FloatingActionButton.extended(
              onPressed: () {
                ref.read(fsmWorkspaceProvider.notifier).createQuotation(
                      customer: fsm.customers.first,
                      country: prefs.country,
                      currency: prefs.currency,
                      description: 'On-Site Field Service & Parts',
                      unitPriceMinor: prefs.country == CountryCode.inCountry ? 250000 : 18500,
                    );
              },
              icon: const Icon(Icons.request_quote),
              label: const Text('New Quote'),
            )
          : null,
    );
  }
}

class InvoicesScreen extends ConsumerWidget {
  const InvoicesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final fsm = ref.watch(fsmWorkspaceProvider);

    return Scaffold(
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Invoices (${fsm.invoices.length})',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 12),
          if (fsm.invoices.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text('No invoices yet. Approve a quotation and convert it in one tap.'),
              ),
            )
          else
            ...fsm.invoices.map(
              (inv) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(inv.invoiceNumber, style: const TextStyle(fontWeight: FontWeight.w700)),
                          Text(
                            formatMoney(inv.totals.grandTotalMinor, inv.currency),
                            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16),
                          ),
                        ],
                      ),
                      Text(
                        '${inv.customerName} • ${inv.status.name} • Due: ${formatMoney(inv.amountDueMinor, inv.currency)}',
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        children: [
                          OutlinedButton.icon(
                            onPressed: () async {
                              final bytes = await buildFieldProDocumentPdf(
                                documentKind: 'INVOICE',
                                businessName: 'FieldPro Service',
                                documentNumber: inv.invoiceNumber,
                                customerName: inv.customerName,
                                currency: inv.currency,
                                lineItems: inv.lineItems,
                                totals: inv.totals,
                                amountPaidMinor: inv.amountPaidMinor,
                                amountDueMinor: inv.amountDueMinor,
                              );
                              if (context.mounted) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  SnackBar(content: Text('Invoice PDF ready (${bytes.length} bytes)')),
                                );
                              }
                            },
                            icon: const Icon(Icons.picture_as_pdf_outlined, size: 18),
                            label: const Text('PDF'),
                          ),
                          if (inv.amountDueMinor > 0)
                            FilledButton(
                              onPressed: () => ref.read(fsmWorkspaceProvider.notifier).recordPayment(
                                    invoiceId: inv.invoiceId,
                                    amountMinor: inv.amountDueMinor,
                                    method: 'upi',
                                  ),
                              child: const Text('Record Full Payment'),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
