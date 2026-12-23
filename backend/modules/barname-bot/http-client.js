// ============================================================
// http-client.js — timeout داینامیک برای endpoint ثبت
// ============================================================

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let axios, CookieJar, axiosCookieJarSupport;
try {
  axios = require('axios');
  CookieJar = require('tough-cookie').CookieJar;
  axiosCookieJarSupport = require('axios-cookiejar-support').wrapper;
} catch (e) {
  console.error('❌ خطا در بارگذاری پکیج‌ها:', e.message);
  axios = null;
}

import { DEFAULT_HEADERS, AJAX_HEADERS, TIMINGS } from './constants.js';
import { log } from './utils.js';

export function createHttpClient(useAjaxHeaders = false) {
  if (!axios) {
    throw new Error('پکیج axios نصب نیست. npm install axios tough-cookie axios-cookiejar-support');
  }

  const jar = new CookieJar();
  const headers = useAjaxHeaders ? { ...AJAX_HEADERS } : { ...DEFAULT_HEADERS };

  const instance = axios.create({
    timeout: TIMINGS.HTTP_TIMEOUT_MS,
    headers,
    jar,
    withCredentials: true,
    maxRedirects: 5,
    decompress: true,
    validateStatus: (s) => s < 600,
  });

  axiosCookieJarSupport(instance);

  instance.interceptors.request.use(
    (config) => {
      log('HTTP-Request', `${config.method.toUpperCase()} ${config.url}`, null, 'request');
      return config;
    },
    (error) => {
      log('HTTP-Request-Error', 'خطا در ارسال درخواست', error.message, 'error');
      return Promise.reject(error);
    }
  );

  instance.interceptors.response.use(
    (response) => {
      log('HTTP-Response', `${response.status} ${response.config.url}`, null,
        response.status >= 400 ? 'error' : 'success');
      return response;
    },
    (error) => {
      log('HTTP-Response-Error', 'خطا در دریافت پاسخ', { message: error.message, code: error.code }, 'error');
      return Promise.reject(error);
    }
  );

  return instance;
}

export async function httpGet(client, url, customHeaders = {}) {
  log('HTTP-GET', url, null, 'request');
  return await client.get(url, { headers: customHeaders });
}

export async function httpPost(client, url, data, customHeaders = {}, timeout = null) {
  log('HTTP-POST', url, null, 'request');
  
  // timeout خاص برای endpoint ثبت (90 ثانیه)
  const finalTimeout = timeout || (url.includes('UpdateRegisterNewOld') ? 90000 : TIMINGS.HTTP_TIMEOUT_MS);
  
  return await client.post(url, data, { 
    headers: customHeaders,
    timeout: finalTimeout
  });
}