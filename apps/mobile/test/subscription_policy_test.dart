import 'package:flutter_test/flutter_test.dart';
import 'package:fieldpro_mobile/core/models/domain_models.dart';
import 'package:fieldpro_mobile/features/subscription/subscription_screen.dart';

void main() {
  test('Google Play SKU catalog matches India INR and US USD launch pricing', () {
    expect(GooglePlaySkuCatalog.proMonthlySku, 'fieldpro_pro_monthly');
    expect(GooglePlaySkuCatalog.proAnnualSku, 'fieldpro_pro_annual');
    expect(
      GooglePlaySkuCatalog.launchPriceMinor(country: CountryCode.inCountry, annual: false),
      29900,
    );
    expect(
      GooglePlaySkuCatalog.launchPriceMinor(country: CountryCode.inCountry, annual: true),
      299000,
    );
    expect(
      GooglePlaySkuCatalog.launchPriceMinor(country: CountryCode.us, annual: false),
      999,
    );
    expect(
      GooglePlaySkuCatalog.launchPriceMinor(country: CountryCode.us, annual: true),
      9990,
    );
  });
}
