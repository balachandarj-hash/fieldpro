import 'package:material_ui/material_ui.dart';

/// Unified FieldPro Material 3 design tokens matching Web Tailwind theme.
class FieldProColors {
  static const Color primary = Color(0xFF1D4ED8); // Field Blue
  static const Color navy = Color(0xFF0F172A); // Deep Navy
  static const Color accent = Color(0xFF0284C7); // Cooling Cyan
  static const Color canvas = Color(0xFFF8FAFC); // Crisp Canvas
  static const Color card = Color(0xFFFFFFFF);
  static const Color border = Color(0xFFE2E8F0);
  static const Color muted = Color(0xFF475569);

  static const Color statusScheduled = Color(0xFF2563EB);
  static const Color statusInProgress = Color(0xFFD97706);
  static const Color statusCompleted = Color(0xFF16A34A);
  static const Color statusOverdue = Color(0xFFDC2626);
}

class FieldProTheme {
  static ThemeData light() {
    final colorScheme = ColorScheme.fromSeed(
      seedColor: FieldProColors.primary,
      primary: FieldProColors.primary,
      secondary: FieldProColors.accent,
      surface: FieldProColors.card,
      error: FieldProColors.statusOverdue,
      brightness: Brightness.light,
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: FieldProColors.canvas,
      appBarTheme: const AppBarTheme(
        backgroundColor: FieldProColors.card,
        foregroundColor: FieldProColors.navy,
        elevation: 0,
        scrolledUnderElevation: 1,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: FieldProColors.card,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: FieldProColors.border),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
          ),
        ),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        backgroundColor: FieldProColors.card,
        indicatorColor: Color(0xFFDBEAFE),
      ),
    );
  }
}
