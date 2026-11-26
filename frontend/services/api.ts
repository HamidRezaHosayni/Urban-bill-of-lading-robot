import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // <--- این خط حیاتی است: ارسال خودکار کوکی در تمام درخواست‌ها
  timeout: 15000,
});

// اینترسپتور پاسخ برای مدیریت خطاهای احراز هویت (مثلاً منقضی شدن توکن)
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // اگر توکن نامعتبر بود، اطلاعات کاربر را از لوکال استوریت پاک کن تا هدر آپدیت شود
      if (typeof window !== 'undefined') {
        localStorage.removeItem('user');
        window.dispatchEvent(new Event('auth-change'));
        // اختیاری: هدایت خودکار به صفحه لاگین
        window.location.href = '/login'; 
      }
    }
    return Promise.reject(error);
  }
);