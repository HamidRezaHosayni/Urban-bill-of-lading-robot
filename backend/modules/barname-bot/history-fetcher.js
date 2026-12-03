// ============================================================
// history-fetcher.js — ساخت payload و دریافت لیست اسناد
// ============================================================

import { httpPost } from './http-client.js';
import { log } from './utils.js';
import {
  URLS_HIST, createTrackedClient, getHistorySession, dropHistorySession, isLoginPage,
} from './session-manager.js';

const COLUMN_SETS = {
  0: ['row', 'dateFarsi', 'time', 'senderFullName', 'receiverFullName', 'driverFullName',
      'car', 'Value', 'insuranceValue', 'sourceAddress', 'destAddress', 'trackingCode', 'btnSelect'],
  1: ['row', 'dateFarsi', 'senderFullName', 'receiverFullName', 'driverFullName',
      'car', 'sourceAddress', 'destAddress', 'btnSelect'],
  2: ['row', 'dateFarsi', 'time', 'driverNationalCode', 'car', 'trackingCode', 'btnSelect'],
};

const DATA_PROPS = {
  dateFarsi: 'dateFarsi', time: 'time', driverFullName: 'driverFullName',
  insuranceValue: 'insuranceValue', trackingCode: 'docNo', driverNationalCode: 'driverNationalCode',
};

function buildPayload({ type, pagination, filters }) {
  const cols = COLUMN_SETS[type] || COLUMN_SETS[0];
  const p = new URLSearchParams();

  p.append('draw', String(pagination.draw));
  p.append('start', String(pagination.start));
  p.append('length', String(pagination.length));

  cols.forEach((name, i) => {
    p.append(`columns[${i}][data]`, DATA_PROPS[name] ?? String(i));
    p.append(`columns[${i}][name]`, name);
    p.append(`columns[${i}][searchable]`, 'false');
    p.append(`columns[${i}][orderable]`, 'false');
    p.append(`columns[${i}][search][value]`, '');
    p.append(`columns[${i}][search][regex]`, 'false');
  });

  p.append('order[0][column]', '0');
  p.append('order[0][dir]', 'asc');
  p.append('search[value]', '');
  p.append('search[regex]', 'false');

  const obj = {
    fromDate: filters.fromDate || '',
    toDate: filters.toDate || '',
    senderName: filters.senderName || '',
    reciverName: filters.reciverName || '',
    driverName: filters.driverName || '',
    driverNationalCode: filters.driverNationalCode || null,
    sourceAddress: filters.sourceAddress || '',
    destAddress: filters.destAddress || '',
    docNo: filters.docNo || '',
    type,
    irCarTag1: filters.irCarTag1 || '',
    irCarTag2: filters.irCarTag2 || '',
    irCarTag3: filters.irCarTag3 || '',
    irCarTag4: filters.irCarTag4 || '',
    freeZoneId: filters.freeZoneId || '',
    freeZoneTwoDigit: filters.freeZoneTwoDigit || '',
    freeZoneNo: filters.freeZoneNo || '',
    HasFreezone: Boolean(filters.freeZoneNo),
  };

  p.append('function', 'GetHistoryFirstList');
  p.append('data', JSON.stringify([obj]));
  return p;
}

export async function fetchDriverHistory(nationalCode, password, { type = 0, pagination, filters = {} } = {}) {
  const pg = {
    draw: Number(pagination?.draw) || 1,
    start: Number(pagination?.start) || 0,
    length: Number(pagination?.length) || 10,
  };

  const attempt = async (force) => {
    const session = await getHistorySession(nationalCode, password, { force });
    const { client, restore } = createTrackedClient(true);
    await restore(session.cookies);

    const res = await httpPost(
      client, URLS_HIST.HISTORY_LIST,
      buildPayload({ type, pagination: pg, filters }).toString(),
      { RequestVerificationToken: session.csrf, Referer: URLS_HIST.HISTORY_PAGE }
    );

    const body = res.data;

    if (res.status === 401 || res.status === 302 || isLoginPage(body)) {
      log('History', 'نشست منقضی به‌نظر می‌رسد', { status: res.status }, 'warning');
      return { expired: true };
    }
    if (res.status !== 200) {
      throw new Error(`دریافت تاریخچه ناموفق بود (Status: ${res.status}).`);
    }

    let parsed = body;
    if (typeof body === 'string') {
      const trimmed = body.trimStart();
      if (trimmed.startsWith('<')) {
        throw new Error('سامانه به‌جای داده، صفحه HTML برگرداند؛ نشست را دوباره بسازید.');
      }
      try { parsed = JSON.parse(body); }
      catch { throw new Error('پاسخ سامانه قابل تحلیل نیست.'); }
    }

    if (parsed?.resultCode && parsed.resultCode !== 200) {
      throw new Error(parsed.resultMessage || 'سامانه خطا برگرداند.');
    }

    const rows = Array.isArray(parsed?.data) ? parsed.data : [];
    log('History', 'لیست دریافت شد', {
      type, rows: rows.length,
      total: parsed?.recordsTotal ?? 0,
    }, 'info');

    return {
      expired: false,
      recordsTotal: Number(parsed?.recordsTotal) || 0,
      recordsFiltered: Number(parsed?.recordsFiltered ?? parsed?.recordsTotal) || 0,
      data: rows,
    };
  };

  let out = await attempt(false);
  if (out.expired) {
    await dropHistorySession(nationalCode);
    out = await attempt(true);
    if (out.expired) throw new Error('نشست سامانه پس از لاگین مجدد هم معتبر نشد.');
  }
  return out;
}

export { dropHistorySession as invalidateHistorySession };