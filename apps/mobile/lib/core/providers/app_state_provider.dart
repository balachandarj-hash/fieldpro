import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../l10n/app_strings.dart';
import '../models/domain_models.dart';

class AppPreferencesState {
  const AppPreferencesState({
    this.country = CountryCode.inCountry,
    this.language = AppLanguage.en,
    this.role = BusinessRole.businessOwner,
    this.isOfflineSimulated = false,
  });

  final CountryCode country;
  final AppLanguage language;
  final BusinessRole role;
  final bool isOfflineSimulated;

  CurrencyCode get currency =>
      country == CountryCode.inCountry ? CurrencyCode.inr : CurrencyCode.usd;

  bool get isOwnerOrAdmin =>
      role == BusinessRole.businessOwner || role == BusinessRole.businessAdmin;

  AppPreferencesState copyWith({
    CountryCode? country,
    AppLanguage? language,
    BusinessRole? role,
    bool? isOfflineSimulated,
  }) {
    return AppPreferencesState(
      country: country ?? this.country,
      language: language ?? this.language,
      role: role ?? this.role,
      isOfflineSimulated: isOfflineSimulated ?? this.isOfflineSimulated,
    );
  }
}

class AppPreferencesNotifier extends StateNotifier<AppPreferencesState> {
  AppPreferencesNotifier() : super(const AppPreferencesState());

  void setCountry(CountryCode country) => state = state.copyWith(country: country);
  void setLanguage(AppLanguage language) => state = state.copyWith(language: language);
  void setRole(BusinessRole role) => state = state.copyWith(role: role);
  void toggleOfflineBanner() =>
      state = state.copyWith(isOfflineSimulated: !state.isOfflineSimulated);
}

final appPreferencesProvider =
    StateNotifierProvider<AppPreferencesNotifier, AppPreferencesState>(
  (ref) => AppPreferencesNotifier(),
);
