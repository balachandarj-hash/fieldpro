export interface HelpKbArticle {
  id: string;
  title: string;
  keywords: string[];
  content: string;
}

export const FIELDPRO_HELP_KB: readonly HelpKbArticle[] = [
  {
    id: 'KB-01',
    title: 'Creating and Managing Customers',
    keywords: ['customer', 'contact', 'equipment', 'ac unit', 'archive', '25 customers'],
    content:
      'Open Customers -> Add Customer (Owner/Admin only). Enter name, phone, residential/commercial type, address, and optional primary equipment/asset profile (type, brand, capacity/spec) for any field service trade. Free plan allows up to 25 active customers; Pro removes this cap.',
  },
  {
    id: 'KB-02',
    title: 'Creating, Assigning, and Updating Service Jobs',
    keywords: ['job', 'work order', 'assign', 'technician', 'checklist', 'photo', 'before', 'after', 'status'],
    content:
      'Open Service Jobs -> Create Job. Select customer, category, priority, schedule, and technician. Status moves Scheduled -> En Route -> In Progress -> Completed. Technicians access only assigned jobs, checklists, and up to 5 before & 5 after compressed photos (max 5 MB). Free plan allows 30 jobs/month.',
  },
  {
    id: 'KB-03',
    title: 'Generating PDF Quotations and Converting to Invoices',
    keywords: ['quotation', 'quote', 'estimate', 'gst', 'sales tax', 'convert', 'pdf'],
    content:
      'Open Quotations -> New Quotation. Add up to 10 line items and optional discount. India GST (CGST/SGST/IGST) or US Sales Tax calculates automatically. Download A4 PDF via PDF button, approve the quote, and click Convert to Invoice in one click. Free plan allows 10 quotations/month.',
  },
  {
    id: 'KB-04',
    title: 'Invoices and Recording Customer Payments',
    keywords: ['invoice', 'payment', 'upi', 'cash', 'card', 'csv', 'balance', 'overdue', 'receipt'],
    content:
      'Open Invoices to issue quick tax invoices or view converted quotes. Download branded PDFs and click Record Payment (UPI, Cash, Bank Transfer, Card, Check) to update balances automatically. Export CSV from Payments. Free plan allows 10 invoices/month.',
  },
  {
    id: 'KB-05',
    title: 'Managing Subscriptions and Billing',
    keywords: ['subscription', 'plan', 'pro', 'free', 'pricing', 'razorpay', 'stripe', 'google play', 'cancel', 'upgrade', 'downgrade'],
    content:
      'Open Subscription (Business Owner only). India Web uses Razorpay (₹299/mo or ₹2,990/yr), USA Web uses Stripe ($9.99/mo or $99.90/yr), and Android uses Google Play Billing (fieldpro_pro_monthly / fieldpro_pro_annual). One Pro subscription unlocks both Web and Android. Downgrading to Free never deletes historical data.',
  },
  {
    id: 'KB-06',
    title: 'Using Reports and Business Settings',
    keywords: ['report', 'revenue', 'analytics', 'settings', 'gstin', 'tax id', 'prefix', 'footer', 'branding'],
    content:
      'Open Reports for live Collected Revenue, Outstanding Balances, Jobs Completed, and Quote Conversion Rate. Open Business Settings to edit business contact details, GSTIN/Tax ID, default tax %, document prefixes, payment terms, and Pro PDF footer notes.',
  },
  {
    id: 'KB-07',
    title: 'Troubleshooting Offline Sync, Notifications, and Sign-In',
    keywords: ['offline', 'sync', 'notification', 'reminder', 'amc', 'login', 'sign in', 'popup', 'verify email'],
    content:
      'Android queues before/after photos offline and flushes them idempotently once online. Schedule AMC and follow-up reminders from Notifications. If Google Sign-In popup is blocked in an embedded preview, use Open in Browser to Sign In. Email signups require verifying your email before onboarding.',
  },
];

export function retrieveRelevantKbArticles(query: string, maxArticles = 3): HelpKbArticle[] {
  const normalized = query.toLowerCase();
  const scored = FIELDPRO_HELP_KB.map((article) => {
    let score = 0;
    for (const kw of article.keywords) {
      if (normalized.includes(kw)) score += 2;
    }
    const words = normalized.split(/\W+/).filter((w) => w.length >= 3);
    for (const w of words) {
      if (article.title.toLowerCase().includes(w)) score += 1;
      if (article.content.toLowerCase().includes(w)) score += 0.5;
    }
    return { article, score };
  })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, maxArticles)
    .map((entry) => entry.article);

  return scored.length > 0 ? scored : FIELDPRO_HELP_KB.slice(0, 2);
}
