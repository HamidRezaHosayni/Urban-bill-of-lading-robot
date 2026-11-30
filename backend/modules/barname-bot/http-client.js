// ============================================================
// http-client.js - کلاینت HTTP با لاگ کامل
// ============================================================

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let axios, CookieJar, axiosCookieJarSupport;

try {
  axios = require('axios');
  const toughCookie = require('tough-cookie');
  CookieJar = toughCookie.CookieJar;
  const support = require('axios-cookiejar-support');
  axiosCookieJarSupport = support.wrapper;
} catch (e) {
  console.error('❌ خطا در بارگذاری پکیج‌ها:', e.message);
  axios = null;
}

import { DEFAULT_HEADERS, AJAX_HEADERS } from './constants.js';
import { log } from './utils.js';

export function createHttpClient(useAjaxHeaders = false) {
  if (!axios) {
    throw new Error('پکیج axios نصب نیست. دستور npm install axios tough-cookie axios-cookiejar-support را اجرا کنید.');
  }

  const jar = new CookieJar();
  const headers = useAjaxHeaders ? { ...AJAX_HEADERS } : { ...DEFAULT_HEADERS };

  log('HTTP', 'ایجاد کلاینت HTTP جدید', {
    jarCreated: true,
    headersType: useAjaxHeaders ? 'AJAX' : 'HTML',
  }, 'info');

  const instance = axios.create({
    timeout: 30000,
    headers: headers,
    jar,
    withCredentials: true,
    maxRedirects: 5,
    validateStatus: function (status) {
      return status < 600;
    },
  });

  axiosCookieJarSupport(instance);

  instance.interceptors.request.use(
    (config) => {
      log('HTTP-Request', `${config.method.toUpperCase()} ${config.url}`, {
        headers: Object.keys(config.headers),
        hasData: !!config.data,
      }, 'request');
      return config;
    },
    (error) => {
      log('HTTP-Request-Error', 'خطا در ارسال درخواست', error.message, 'error');
      return Promise.reject(error);
    }
  );

  instance.interceptors.response.use(
    (response) => {
      log('HTTP-Response', `${response.status} ${response.config.url}`, {
        status: response.status,
        statusText: response.statusText,
        contentType: response.headers['content-type'],
        contentLength: response.headers['content-length'],
        cookiesSet: response.headers['set-cookie'] ? response.headers['set-cookie'].length : 0,
      }, response.status >= 400 ? 'error' : 'success');

      return response;
    },
    (error) => {
      log('HTTP-Response-Error', 'خطا در دریافت پاسخ', {
        message: error.message,
        code: error.code,
        status: error.response?.status,
      }, 'error');
      return Promise.reject(error);
    }
  );

  return instance;
}

export async function httpGet(client, url, customHeaders = {}) {
  log('HTTP-GET', `درخواست GET به: ${url}`, Object.keys(customHeaders), 'request');

  try {
    const response = await client.get(url, {
      headers: customHeaders,
    });

    log('HTTP-GET-Result', `پاسخ دریافت شد`, {
      status: response.status,
      url: response.config.url,
      finalUrl: response.request?.res?.responseUrl || response.config.url,
      dataLength: typeof response.data === 'string' ? response.data.length : 'object',
    }, 'success');

    return response;
  } catch (error) {
    log('HTTP-GET-Error', `خطا در GET`, {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: url,
    }, 'error');
    throw error;
  }
}

export async function httpPost(client, url, data, customHeaders = {}) {
  log('HTTP-POST', `درخواست POST به: ${url}`, {
    headers: Object.keys(customHeaders),
    dataLength: typeof data === 'string' ? data.length : 'object',
  }, 'request');

  try {
    const response = await client.post(url, data, {
      headers: customHeaders,
    });

    log('HTTP-POST-Result', `پاسخ دریافت شد`, {
      status: response.status,
      url: response.config.url,
      contentType: response.headers['content-type'],
    }, 'success');

    return response;
  } catch (error) {
    log('HTTP-POST-Error', `خطا در POST`, {
      message: error.message,
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: url,
    }, 'error');
    throw error;
  }
}