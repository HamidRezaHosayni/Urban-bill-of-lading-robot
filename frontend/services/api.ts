import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
  timeout: 15000,
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined') {
      const status = error.response?.status;
      const data = error.response?.data;
      const message = data?.message || '';

      // ✅ حساب غیرفعال → هدایت به صفحه account-disabled
      const isDisabled =
        status === 403 &&
        (data?.code === 'ACCOUNT_DISABLED' || message.includes('غیرفعال'));

      if (isDisabled) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        window.dispatchEvent(new Event('auth-change'));
        if (!window.location.pathname.startsWith('/account-disabled')) {
          window.location.href = '/account-disabled';
        }
        return Promise.reject(error);
      }

      // توکن نامعتبر → صفحه لاگین
      if (status === 401) {
        localStorage.removeItem('user');
        window.dispatchEvent(new Event('auth-change'));
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);