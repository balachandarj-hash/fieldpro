import 'package:material_ui/material_ui.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'core/routing/app_router.dart';
import 'core/theme/fieldpro_theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: FieldProApp()));
}

class FieldProApp extends StatelessWidget {
  const FieldProApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'FieldPro',
      debugShowCheckedModeBanner: false,
      theme: FieldProTheme.light(),
      routerConfig: appRouter,
    );
  }
}
