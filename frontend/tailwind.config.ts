import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        // اینجا نام فونتی که در CSS تعریف کردید را قرار می‌دهیم
        sans: ['Vazirmatn', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // اگر رنگ‌های خاصی دارید اینجا اضافه کنید
      }
    },
  },
  plugins: [],
};
export default config;