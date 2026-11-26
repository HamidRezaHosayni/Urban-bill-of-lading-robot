import type { Metadata } from 'next';
import './globals.css';
import Header from '@/components/shared/Header';
import Footer from '@/components/shared/Footer';

import { Toaster } from 'sonner';

export const metadata: Metadata = {
  title: 'دستیار هوشمند بارنامه شهری',
  description: 'سامانه سریع صدور و پیگیری بارنامه شهری',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        {/* اعمال فوری تم ذخیره‌شده قبل از رندر صفحه برای جلوگیری از پرش رنگ */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-slate-50 text-slate-800 dark:bg-[#04070f] dark:text-slate-100 transition-colors duration-300">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />

        {/* اضافه کردن Toaster برای نمایش پیام‌ها */}
        <Toaster 
          position="top-center" 
          richColors 
          theme="system" // به صورت خودکار با تم دارک/لایت سایت هماهنگ می‌شود
        />
        
      </body>
    </html>
  );
}