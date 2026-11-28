import type { Metadata } from 'next';
import './globals.css';
import { Toaster } from 'sonner';

export const metadata: Metadata = {
  title: 'دستیار هوشمند بارنامه شهری',
  description: 'سامانه سریع صدور و پیگیری بارنامه شهری',
};

// این خط بسیار مهم است: export default function
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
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
      <body className="min-h-screen bg-slate-50 text-slate-800 dark:bg-[#04070f] dark:text-slate-100 transition-colors duration-300">
        {children}
        <Toaster position="top-center" richColors theme="system" />
      </body>
    </html>
  );
}