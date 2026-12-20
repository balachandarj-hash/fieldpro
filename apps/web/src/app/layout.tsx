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
    default: 'FieldPro — Field Service Management for HVAC & Service Teams',
    template: '%s | FieldPro',
  },
  description:
    'Manage your entire HVAC and field service business from one simple platform. Customers, service jobs, PDF quotes, GST & Sales Tax invoices, and offline Android sync.',
  applicationName: 'FieldPro',
  keywords: [
    'HVAC software',
    'AC repair billing app',
    'field service management India',
    'field service management USA',
    'HVAC invoicing',
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <RegionProvider>
          <AuthProvider>{children}</AuthProvider>
        </RegionProvider>
      </body>
    </html>
  );
}
