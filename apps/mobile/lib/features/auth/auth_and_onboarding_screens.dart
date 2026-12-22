import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/config/firebase_config.dart';
import '../../core/models/domain_models.dart';
import '../../core/providers/app_state_provider.dart';
import '../../core/theme/fieldpro_theme.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  @override
  void dispose() {
    _emailCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Sign in to FieldPro')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            const Text(
              'Shared Cloud Workspace',
              style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: FieldProColors.navy),
            ),
            const SizedBox(height: 6),
            const Text(
              'Project: ${FieldProFirebaseConfig.projectId} • DB: ${FieldProFirebaseConfig.firestoreDatabaseId}',
              style: TextStyle(fontSize: 12, color: FieldProColors.muted),
            ),
            const SizedBox(height: 20),
            OutlinedButton.icon(
              onPressed: () => context.go('/onboarding'),
              icon: const Icon(Icons.login),
              label: const Text('Continue with Google'),
            ),
            const SizedBox(height: 16),
            Form(
              key: _formKey,
              child: Column(
                children: [
                  TextFormField(
                    controller: _emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    decoration: const InputDecoration(
                      labelText: 'Work Email',
                      border: OutlineInputBorder(),
                    ),
                    validator: (val) =>
                        (val == null || !val.contains('@')) ? 'Enter a valid email' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: _passwordCtrl,
                    obscureText: true,
                    decoration: const InputDecoration(
                      labelText: 'Password',
                      border: OutlineInputBorder(),
                    ),
                    validator: (val) =>
                        (val == null || val.length < 8) ? 'Minimum 8 characters' : null,
                  ),
                  const SizedBox(height: 18),
                  SizedBox(
                    width: double.infinity,
                    child: FilledButton(
                      onPressed: () {
                        if (_formKey.currentState?.validate() ?? false) {
                          context.go('/dashboard');
                        }
                      },
                      child: const Text('Sign In'),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: () => context.go('/onboarding'),
              child: const Text('New business? Launch 5-minute Onboarding →'),
            ),
          ],
        ),
      ),
    );
  }
}

class OnboardingWizardScreen extends ConsumerStatefulWidget {
  const OnboardingWizardScreen({super.key});

  @override
  ConsumerState<OnboardingWizardScreen> createState() => _OnboardingWizardScreenState();
}

class _OnboardingWizardScreenState extends ConsumerState<OnboardingWizardScreen> {
  final _formKey = GlobalKey<FormState>();
  final _businessNameCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController();
  final _cityCtrl = TextEditingController();
  String _selectedTrade = 'hvac';
  final Set<String> _selectedServices = {'AC Repair', 'Gas Refill'};

  static const _tradeOptions = <String, String>{
    'hvac': 'HVAC & Air Conditioning',
    'ac_repair': 'AC Repair & Cooling',
    'hvac_install': 'HVAC Installation',
    'plumbing': 'Plumbing & Pipework',
    'electrical': 'Electrical Services',
    'solar': 'Solar & Inverter Systems',
    'appliance_repair': 'Appliance Repair',
    'water_purifier': 'Water Purifier / RO',
    'security_cctv': 'Security, CCTV & Access',
    'pest_control': 'Pest Control & Sanitization',
    'elevator_lift': 'Elevator & Lift Service',
    'telecom_it': 'Telecom & Field IT',
    'landscaping': 'Landscaping & Pool Care',
    'cleaning_facility': 'Cleaning & Facility Care',
    'general_maintenance': 'General Maintenance',
    'other_field_service': 'Other Field Service',
  };

  static const _tradeServices = <String, List<String>>{
    'hvac': ['AC Repair', 'Split AC Install', 'HVAC Maintenance', 'Gas Refill', 'AMC Contracts'],
    'ac_repair': ['Split AC Repair', 'Window AC Service', 'Gas Refill', 'PCB Repair', 'Seasonal AMC'],
    'hvac_install': ['VRF Installation', 'Ductwork', 'Chiller Setup', 'Site Survey', 'AMC Contracts'],
    'plumbing': ['Leak Repair', 'Pipe & Fixture Install', 'Drain Cleaning', 'Water Heater', 'Plumbing AMC'],
    'electrical': ['Wiring & Rewiring', 'Panel & Breakers', 'UPS & Generator', 'EV Charger', 'Safety Audit'],
    'solar': ['Rooftop Solar Install', 'Inverter Service', 'Panel Cleaning', 'Net Metering', 'Solar AMC'],
    'appliance_repair': ['Washing Machine', 'Refrigerator', 'Microwave & Oven', 'Dishwasher', 'Appliance AMC'],
    'water_purifier': ['RO Filter Change', 'Purifier Install', 'Pump Repair', 'TDS Testing', 'RO AMC'],
    'security_cctv': ['CCTV Install', 'DVR / NVR Repair', 'Biometric Access', 'Intercom', 'Security AMC'],
    'pest_control': ['General Pest', 'Termite Control', 'Rodent Proofing', 'Sanitization', 'Pest AMC'],
    'elevator_lift': ['Monthly Lift Maint.', 'Breakdown Callout', 'Door Sensors', 'Safety Audit', 'Lift AMC'],
    'telecom_it': ['Wi-Fi & Router', 'Fiber & Cabling', 'Workstation Setup', 'Rack Maint.', 'Managed IT AMC'],
    'landscaping': ['Lawn Care', 'Irrigation Setup', 'Pool Maintenance', 'Pump Service', 'Grounds AMC'],
    'cleaning_facility': ['Deep Cleaning', 'Tank Cleaning', 'Carpet Care', 'Glass Cleaning', 'Facility AMC'],
    'general_maintenance': ['General Repairs', 'Carpentry', 'Painting', 'Minor Fixes', 'Building AMC'],
    'other_field_service': ['On-Site Diagnostics', 'Equipment Repair', 'Installation', 'Preventive Maint.', 'Annual AMC'],
  };

  List<String> get _serviceOptions =>
      _tradeServices[_selectedTrade] ?? _tradeServices['general_maintenance']!;

  @override
  void dispose() {
    _businessNameCtrl.dispose();
    _emailCtrl.dispose();
    _phoneCtrl.dispose();
    _cityCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final prefs = ref.watch(appPreferencesProvider);

    return Scaffold(
      appBar: AppBar(title: const Text('Business Onboarding')),
      body: SafeArea(
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              const Text(
                'Configure your field service workspace',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 6),
              const Text(
                'Built for HVAC, plumbing, electrical, solar, appliance repair, maintenance, and all field service teams.',
                style: TextStyle(color: FieldProColors.muted, fontSize: 13),
              ),
              const SizedBox(height: 18),
              TextFormField(
                controller: _businessNameCtrl,
                decoration: const InputDecoration(
                  labelText: 'Business Name',
                  border: OutlineInputBorder(),
                ),
                validator: (val) =>
                    (val == null || val.trim().length < 2) ? 'Enter your business name' : null,
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _selectedTrade,
                decoration: const InputDecoration(
                  labelText: 'Field Service Industry / Trade',
                  border: OutlineInputBorder(),
                ),
                items: _tradeOptions.entries
                    .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value)))
                    .toList(),
                onChanged: (val) {
                  if (val == null) return;
                  setState(() {
                    _selectedTrade = val;
                    _selectedServices
                      ..clear()
                      ..addAll((_tradeServices[val] ?? const ['Repair']).take(2));
                  });
                },
              ),
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                decoration: BoxDecoration(
                  color: FieldProColors.background,
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(color: FieldProColors.border),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.location_on_outlined, size: 18, color: FieldProColors.primary),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Detected Region: ${prefs.detectedCountryName} (${prefs.currency == CurrencyCode.inr ? 'INR ₹' : 'USD \$'} · ${prefs.taxLabel})',
                        style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _emailCtrl,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Business Email',
                  border: OutlineInputBorder(),
                ),
                validator: (val) =>
                    (val == null || !val.contains('@')) ? 'Enter a valid email' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Contact Number',
                  border: OutlineInputBorder(),
                ),
                validator: (val) =>
                    (val == null || val.trim().length < 7) ? 'Enter a valid contact number' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _cityCtrl,
                decoration: const InputDecoration(
                  labelText: 'City',
                  border: OutlineInputBorder(),
                ),
                validator: (val) =>
                    (val == null || val.trim().length < 2) ? 'Enter your city' : null,
              ),
              const SizedBox(height: 16),
              const Text('Services Offered', style: TextStyle(fontWeight: FontWeight.w600)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: _serviceOptions.map((service) {
                  final selected = _selectedServices.contains(service);
                  return FilterChip(
                    label: Text(service),
                    selected: selected,
                    onSelected: (on) {
                      setState(() {
                        if (on) {
                          _selectedServices.add(service);
                        } else if (_selectedServices.length > 1) {
                          _selectedServices.remove(service);
                        }
                      });
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: () {
                  if (_formKey.currentState?.validate() ?? false) {
                    context.go('/dashboard');
                  }
                },
                child: const Text('Launch Workspace'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
