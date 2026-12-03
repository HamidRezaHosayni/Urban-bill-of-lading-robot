import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه راننده نامعتبر است');

export const historyQuerySchema = z.object({
  tab: z.enum(['real', 'draft', 'daily']).optional().default('real'),
  draw: z.coerce.number().int().min(1).optional().default(1),
  start: z.coerce.number().int().min(0).optional().default(0),
  length: z.coerce.number().int().min(1).max(100).optional().default(10),

  fromDate: z.string().trim().max(20).optional().default(''),
  toDate: z.string().trim().max(20).optional().default(''),
  senderName: z.string().trim().max(80).optional().default(''),
  reciverName: z.string().trim().max(80).optional().default(''),
  sourceAddress: z.string().trim().max(120).optional().default(''),
  destAddress: z.string().trim().max(120).optional().default(''),
  docNo: z.string().trim().max(30).optional().default(''),
});

export const TAB_TYPE = { real: 0, draft: 1, daily: 2 };

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
};

const joinName = (first, last) => `${first ?? ''} ${last ?? ''}`.trim();

const buildPlate = (r) => {
  if (r?.truckTagType === false) {
    return `${r.t1 ?? ''}|${r.t4 ?? ''}-${r.StringT3 ?? ''}-${r.t2 ?? ''}`;
  }
  if (r?.t3 == null) return `${r.StringT1 ?? ''}-${r.t2 ?? ''}`;
  return `(${r.StringT1 ?? ''}):${r.t2 ?? ''}-${r.t3 ?? ''}`;
};

const buildPlace = (address, city, state) => {
  const parts = [address, city, state].filter(Boolean);
  return { address: address ?? '', city: city ?? '', state: state ?? '', full: parts.join(' - ') };
};

const STATUS_LABELS = { 1: 'ثبت اولیه', 2: 'ابطال شده', 3: 'صادر شده' };

export const mapHistoryRow = (r = {}) => ({
  id: r.id != null ? String(r.id) : null,
  date: r.dateFarsi ?? '',
  time: r.time ?? '',

  senderName: joinName(r.senderFirstName, r.senderLastName),
  senderFirstName: r.senderFirstName ?? '',
  senderLastName: r.senderLastName ?? '',

  receiverName: joinName(r.receiverFirstName, r.receiverLastName),
  receiverFirstName: r.receiverFirstName ?? '',
  receiverLastName: r.receiverLastName ?? '',

  driverName: r.driverFullName ?? '',
  driverNationalCode: r.driverNationalCode ?? '',

  plate: buildPlate(r),
  plateRaw: {
    t1: r.t1 ?? '', t2: r.t2 ?? '', t3: r.t3 ?? '', t4: r.t4 ?? '',
    StringT1: r.StringT1 ?? '', StringT3: r.StringT3 ?? '',
    truckTagType: r.truckTagType ?? null,
  },

  value: num(r.value),
  valueRaw: Number(r.value) || 0,
  insuranceValue: num(r.insuranceValue),
  insuranceValueRaw: Number(r.insuranceValue) || 0,

  origin: buildPlace(r.sourceAddress, r.sourceCityName, r.sourceStateName),
  destination: buildPlace(r.destAddress, r.destCityName, r.destStateName),

  trackingCode: r.docNo != null ? String(r.docNo) : '',
  status: Number(r.status) || 0,
  statusLabel: STATUS_LABELS[Number(r.status)] || 'نامشخص',
  isCancelled: Number(r.status) === 2,
  isToday: r.IsTodayBarname === true,
  canIssue: r.canIssue === true,
  canCancel: Number(r.status) === 3 && r.IsTodayBarname === true,
});