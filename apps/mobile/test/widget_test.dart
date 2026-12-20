import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fieldpro_mobile/main.dart';

void main() {
  testWidgets('FieldProApp renders Dashboard and Material 3 navigation', (tester) async {
    await tester.pumpWidget(const ProviderScope(child: FieldProApp()));
    await tester.pumpAndSettle();

    expect(find.text('FieldPro'), findsOneWidget);
    expect(find.text('Customers'), findsWidgets);
    expect(find.text('Jobs'), findsWidgets);
    expect(find.text('0 / 25'), findsOneWidget);
    expect(find.text('0 / 30'), findsOneWidget);
  });
}
