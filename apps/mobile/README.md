# FieldPro Android Application (`apps/mobile`)

Native Flutter Android application built with Flutter 3.50, Dart 3.14, Material 3 (`material_ui`), Riverpod, and `go_router`.

## Local Development & Verification

```bash
cd apps/mobile
flutter pub get
flutter analyze --fatal-infos
flutter test
flutter build apk --debug
```

## Architecture Highlights
- **Unified Design System**: `FieldProTheme` mirrors the Web Tailwind palette (`#1D4ED8` Field Blue, `#0F172A` Deep Navy, `#F8FAFC` Crisp Canvas) with `>= 48dp` outdoor-readable controls.
- **Cross-Platform Business Rules Parity**: `lib/core/rules/business_rules.dart` mirrors `@fieldpro/business-rules` integer minor-unit GST/Sales Tax, Free/Pro quota checks, and INR/USD formatting—verified by `test/business_rules_test.dart`.
- **Role-Aware Navigation**: Covers all 7 required sections (`Dashboard`, `Customers`, `Jobs`, `Quotations`, `Invoices`, `Notifications`, `Settings`) while scoping Technicians away from owner financials/billing.
- **i18n**: Externalized `AppStrings` supporting English (`en`) and Tamil (`ta`).
