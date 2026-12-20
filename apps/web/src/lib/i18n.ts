export type UiLanguage = 'en' | 'ta';

export interface TranslationDictionary {
  nav: {
    features: string;
    pricing: string;
    login: string;
    startFree: string;
    dashboard: string;
  };
  hero: {
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
  };
  pricing: {
    heading: string;
    subheading: string;
    monthly: string;
    annual: string;
    saveNote: string;
    freeCta: string;
    proCta: string;
  };
}

export const TRANSLATIONS: Record<UiLanguage, TranslationDictionary> = {
  en: {
    nav: {
      features: 'Features',
      pricing: 'Pricing',
      login: 'Log in',
      startFree: 'Start Free',
      dashboard: 'Open App',
    },
    hero: {
      title: 'Manage your entire service business from one simple platform.',
      subtitle:
        'Built for HVAC, plumbing, electrical, solar, appliance repair, maintenance, and all field service teams across India and the United States. Schedule jobs, send PDF quotes and GST/Sales Tax invoices, track payments, and sync offline on Android.',
      primaryCta: 'Create Free Account',
      secondaryCta: 'Explore Features',
    },
    pricing: {
      heading: 'Simple, transparent pricing for growing service teams',
      subheading:
        'Start free with zero credit card required. Upgrade anytime on Web or Android—one subscription unlocks both.',
      monthly: 'Monthly',
      annual: 'Annual',
      saveNote: '2 months free',
      freeCta: 'Start on Free Plan',
      proCta: 'Upgrade to Pro',
    },
  },
  ta: {
    nav: {
      features: 'அம்சங்கள்',
      pricing: 'விலை',
      login: 'உள்நுழைக',
      startFree: 'இலவசமாகத் தொடங்குக',
      dashboard: 'பயன்பாட்டைத் திற',
    },
    hero: {
      title: 'உங்கள் முழு சேவை வணிகத்தையும் ஒரே எளிய தளத்தில் நிர்வகிக்கவும்.',
      subtitle:
        'HVAC, பிளம்பிங், எலக்ட்ரிக்கல், சோலார், உபகரண பழுதுபார்ப்பு மற்றும் அனைத்து கள சேவை நிறுவனங்களுக்காக உருவாக்கப்பட்டது. பணிகள், வாடிக்கையாளர்கள், PDF மதிப்பீடுகள், GST ரசீதுகள் மற்றும் ஆஃப்லைன் ஆண்ட்ராய்டு ஒத்திசைவு அனைத்தும் ஒரே இடத்தில்.',
      primaryCta: 'இலவச கணக்கை உருவாக்கவும்',
      secondaryCta: 'அம்சங்களைப் பார்க்கவும்',
    },
    pricing: {
      heading: 'வளரும் சேவை குழுக்களுக்கான எளிய விலை',
      subheading:
        'இலவசமாகத் தொடங்குங்கள். எப்போது வேண்டுமானாலும் Pro திட்டத்திற்கு மேம்படுத்துங்கள்.',
      monthly: 'மாதாந்திரம்',
      annual: 'ஆண்டுதோறும்',
      saveNote: '2 மாதங்கள் இலவசம்',
      freeCta: 'இலவச திட்டத்தில் தொடங்குக',
      proCta: 'Pro திட்டத்திற்கு மாறுக',
    },
  },
};
