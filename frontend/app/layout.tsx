import type { Metadata } from 'next';
import './globals.css'; // این خط حیاتی است
import Header from '@/components/shared/Header';
import Footer from '@/components/shared/Footer';

export const metadata: Metadata = {
  title: 'دستیار هوشمند بارنامه شهری',
  description: 'سامانه هوشمند صدور بارنامه شهری',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl">
      {/* اضافه کردن font-sans برای اعمال فونت وزیر از طریق تیلویند */}
      <body className="min-h-screen bg-slate-50 antialiased flex flex-col font-sans">
        <Header />
        <main className="flex-grow container mx-auto px-4 py-6">
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}