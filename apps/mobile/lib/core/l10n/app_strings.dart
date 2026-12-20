enum AppLanguage { en, ta }

class AppStrings {
  const AppStrings(this.language);

  final AppLanguage language;

  bool get _isTa => language == AppLanguage.ta;

  String get appName => 'FieldPro';
  String get dashboard => _isTa ? 'முகப்பு' : 'Dashboard';
  String get customers => _isTa ? 'வாடிக்கையாளர்கள்' : 'Customers';
  String get jobs => _isTa ? 'பணிகள்' : 'Jobs';
  String get quotations => _isTa ? 'மதிப்பீடுகள்' : 'Quotations';
  String get invoices => _isTa ? 'ரசீதுகள்' : 'Invoices';
  String get notifications => _isTa ? 'அறிவிப்புகள்' : 'Notifications';
  String get settings => _isTa ? 'அமைப்புகள்' : 'Settings';
  String get syncedLabel => _isTa ? 'ஒத்திசைக்கப்பட்டது' : 'Synced';
  String get offlineLabel => _isTa ? 'ஆஃப்லைன்' : 'Offline';
}
