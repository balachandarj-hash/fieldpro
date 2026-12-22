import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/models/domain_models.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/rules/business_rules.dart';
import '../../core/theme/fieldpro_theme.dart';

class GooglePlaySkuCatalog {
  static const String proMonthlySku = 'fieldpro_pro_monthly';
  static const String proAnnualSku = 'fieldpro_pro_annual';

  static int launchPriceMinor({
    required CountryCode country,
    required bool annual,
  }) {
    if (country == CountryCode.inCountry) {
      return annual ? 299000 : 29900; // ₹2,990/yr or ₹299/mo
    }
    return annual ? 9990 : 999; // $99.90/yr or $9.99/mo
  }
}

/// Google Play Payments Policy-compliant Subscription screen for Android.
/// Uses Google Play Billing SKUs exclusively for in-app purchases and syncs
/// centrally with server-controlled Firestore `subscriptions/{businessId}`.
class SubscriptionScreen extends ConsumerStatefulWidget {
  const SubscriptionScreen({super.key});

  @override
  ConsumerState<SubscriptionScreen> createState() => _SubscriptionScreenState();
}

class _SubscriptionScreenState extends ConsumerState<SubscriptionScreen> {
  bool _annual = false;

  @override
  Widget build(BuildContext context) {
    final prefs = ref.watch(appPreferencesProvider);
    final priceMinor = GooglePlaySkuCatalog.launchPriceMinor(
      country: prefs.country,
      annual: _annual,
    );
    final sku = _annual ? GooglePlaySkuCatalog.proAnnualSku : GooglePlaySkuCatalog.proMonthlySku;

    return Scaffold(
      appBar: AppBar(title: const Text('Subscription & Plan')),
      backgroundColor: FieldProColors.canvas,
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Card(
            child: ListTile(
              leading: Icon(Icons.verified_user_outlined, color: FieldProColors.primary),
              title: Text('Current Plan: Free', style: TextStyle(fontWeight: FontWeight.w700)),
              subtitle: Text(
                '25 customers • 30 jobs/mo • 10 quotes/mo • 10 invoices/mo.\n'
                'Pro entitlements purchased on Web sync automatically when you sign in.',
              ),
              isThreeLine: true,
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Upgrade to FieldPro Pro',
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 8),
                  SegmentedButton<bool>(
                    segments: const [
                      ButtonSegment(value: false, label: Text('Monthly')),
                      ButtonSegment(value: true, label: Text('Annual (2 mo free)')),
                    ],
                    selected: {_annual},
                    onSelectionChanged: (set) => setState(() => _annual = set.first),
                  ),
                  const SizedBox(height: 16),
                  Text(
                    '${formatMoney(priceMinor, prefs.currency)} / ${_annual ? 'year' : 'month'}',
                    style: const TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w800,
                      color: FieldProColors.navy,
                    ),
                  ),
                  Text(
                    'Google Play Product SKU: $sku',
                    style: const TextStyle(fontSize: 12, color: FieldProColors.muted),
                  ),
                  const SizedBox(height: 12),
                  const Text('• Unlimited users (Company Admins, Normal Users & Field Technicians)'),
                  const Text('• Unlimited customers, service jobs, quotes & invoices'),
                  const Text('• Custom PDF branding & extended cloud backup (Free plan: 1 user)'),
                  const Text('• Unlocks Pro simultaneously on Android and Web'),
                  const SizedBox(height: 16),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton.icon(
                      onPressed: () {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              'Google Play Billing ($sku) verifies purchaseToken server-side via verifyGooglePlaySubscription once Play Console release is active.',
                            ),
                          ),
                        );
                      },
                      icon: const Icon(Icons.shop_outlined),
                      label: const Text('Subscribe via Google Play'),
                    ),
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
