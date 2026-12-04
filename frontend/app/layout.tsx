import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'sonner';
import ThemeScript from '@/components/shared/ThemeScript';

export const metadata: Metadata = {
  title: 'سامانه بارنامه شهری',
  description: 'سامانه هوشمند ثبت و صدور بارنامه شهری',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-800 transition-colors duration-300 dark:bg-[#04070f] dark:text-slate-100">
        <main className="flex-1">{children}</main>
        <Toaster position="top-center" richColors theme="system" />
      </body>
    </html>
  );
}