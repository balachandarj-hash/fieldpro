import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { RegionProvider } from '@/lib/region';
import { AuthProvider } from '@/lib/auth';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'FieldPro — All-in-One Field Service Management Platform',
    template: '%s | FieldPro',
  },
  description:
    'Manage your entire field service business from one simple platform—built for HVAC, plumbing, electrical, solar, appliance repair, maintenance, and all field service teams.',
  applicationName: 'FieldPro',
  keywords: [
    'field service management software',
    'HVAC software',
    'plumbing electrical solar billing app',
    'field service management India',
    'field service management USA',
    'service business invoicing',
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <RegionProvider>
          <AuthProvider>{children}</AuthProvider>
        </RegionProvider>
      </body>
    </html>
  );
}
