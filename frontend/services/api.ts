import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
  timeout: 15000,
});

const clearSession = () => {
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  window.dispatchEvent(new Event('auth-change'));
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined') {
      const status = error.response?.status;
      const data = error.response?.data;
      const message = data?.message || '';
      const path = window.location.pathname;

      const noAccess =
        status === 403 &&
        (data?.code === 'ACCOUNT_DISABLED' ||
          data?.code === 'NO_SUBSCRIPTION' ||
          message.includes('غیرفعال') ||
          message.includes('اشتراک'));

      // ✅ بدون اشتراک / غیرفعال → صفحه تهیه اشتراک (بدون توکن)
      if (noAccess) {
        clearSession();
        if (!path.startsWith('/subscribe') && !path.startsWith('/account-disabled')) {
          window.location.href = '/subscribe';
        }
        return Promise.reject(error);
      }

      // ✅ توکن نامعتبر → صفحه ورود
      if (status === 401) {
        clearSession();
        if (!path.startsWith('/login') && !path.startsWith('/subscribe')) {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);