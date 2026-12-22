import 'dart:convert';
import 'dart:io';
import 'dart:ui';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../l10n/app_strings.dart';
import '../models/domain_models.dart';

class AppPreferencesState {
  const AppPreferencesState({
    this.country = CountryCode.us,
    this.detectedCountryCode = 'US',
    this.detectedCountryName = 'United States',
    this.taxLabel = 'Sales Tax',
    this.language = AppLanguage.en,
    this.role = BusinessRole.businessOwner,
    this.isOfflineSimulated = false,
  });

  final CountryCode country;
  final String detectedCountryCode;
  final String detectedCountryName;
  final String taxLabel;
  final AppLanguage language;
  final BusinessRole role;
  final bool isOfflineSimulated;

  CurrencyCode get currency =>
      country == CountryCode.inCountry ? CurrencyCode.inr : CurrencyCode.usd;

  bool get isOwnerOrAdmin =>
      role == BusinessRole.businessOwner || role == BusinessRole.businessAdmin;

  bool get isOperator =>
      isOwnerOrAdmin || role == BusinessRole.staff;

  AppPreferencesState copyWith({
    CountryCode? country,
    String? detectedCountryCode,
    String? detectedCountryName,
    String? taxLabel,
    AppLanguage? language,
    BusinessRole? role,
    bool? isOfflineSimulated,
  }) {
    return AppPreferencesState(
      country: country ?? this.country,
      detectedCountryCode: detectedCountryCode ?? this.detectedCountryCode,
      detectedCountryName: detectedCountryName ?? this.detectedCountryName,
      taxLabel: taxLabel ?? this.taxLabel,
      language: language ?? this.language,
      role: role ?? this.role,
      isOfflineSimulated: isOfflineSimulated ?? this.isOfflineSimulated,
    );
  }
}

class AppPreferencesNotifier extends StateNotifier<AppPreferencesState> {
  AppPreferencesNotifier() : super(_initialFromDeviceLocale()) {
    detectRegionFromIp();
  }

  static const _geoEndpoint = 'https://fieldpro-app.cloud.run/api/geo';

  static AppPreferencesState _initialFromDeviceLocale() {
    try {
      final localeCountry = PlatformDispatcher.instance.locale.countryCode?.toUpperCase() ?? '';
      final tzName = DateTime.now().timeZoneName.toUpperCase();
      final isIndia = localeCountry == 'IN' || tzName == 'IST';
      if (isIndia) {
        return const AppPreferencesState(
          country: CountryCode.inCountry,
          detectedCountryCode: 'IN',
          detectedCountryName: 'India',
          taxLabel: 'GST',
        );
      }
      if (localeCountry.isNotEmpty && localeCountry != 'US') {
        return AppPreferencesState(
          country: CountryCode.us,
          detectedCountryCode: localeCountry,
          detectedCountryName: localeCountry,
          taxLabel: 'Tax / VAT',
        );
      }
    } catch (_) {
      // ignore platform lookup errors
    }
    return const AppPreferencesState();
  }

  /// Resolves the device's real country and regional currency from IP via FieldPro's /api/geo.
  Future<void> detectRegionFromIp() async {
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 2);
    try {
      final req = await client.getUrl(Uri.parse(_geoEndpoint));
      final res = await req.close().timeout(const Duration(seconds: 2));
      if (res.statusCode == 200) {
        final raw = await res.transform(utf8.decoder).join();
        final data = jsonDecode(raw) as Map<String, dynamic>;
        final billing = (data['billingCountry'] as String? ?? 'US').toUpperCase();
        final detectedCode = (data['detectedCountryCode'] as String? ?? billing).toUpperCase();
        final detectedName = (data['detectedCountryName'] as String? ?? detectedCode);
        final tax = (data['taxLabel'] as String? ?? (billing == 'IN' ? 'GST' : 'Sales Tax'));
        if (!mounted) return;
        state = state.copyWith(
          country: billing == 'IN' ? CountryCode.inCountry : CountryCode.us,
          detectedCountryCode: detectedCode,
          detectedCountryName: detectedName,
          taxLabel: tax,
          language: detectedCode == 'IN' ? state.language : AppLanguage.en,
        );
      }
    } catch (_) {
      // Keep locale/timezone fallback seamlessly when offline
    } finally {
      client.close(force: true);
    }
  }

  void setLanguage(AppLanguage language) => state = state.copyWith(language: language);
  void setRole(BusinessRole role) => state = state.copyWith(role: role);
  void toggleOfflineBanner() =>
      state = state.copyWith(isOfflineSimulated: !state.isOfflineSimulated);
}

final appPreferencesProvider =
    StateNotifierProvider<AppPreferencesNotifier, AppPreferencesState>(
  (ref) => AppPreferencesNotifier(),
);
