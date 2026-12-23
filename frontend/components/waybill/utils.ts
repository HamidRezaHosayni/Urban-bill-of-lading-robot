import type { Driver, LoadItem } from './types';

export const cn = (...classes: (string | false | null | undefined)[]) =>
  classes.filter(Boolean).join(' ');

export const getIn = (obj: any, path: string): any =>
  path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);

export const toEnglishDigits = (value: unknown): string =>
  String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export const onlyDigits = (value: unknown): string => toEnglishDigits(value).replace(/\D/g, '');

export const formatMoney = (value: unknown): string => {
  const digits = onlyDigits(value);
  return digits ? digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : '';
};

export const faDate = (iso?: string | null): string => {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
};

export const faDateTime = (iso?: string | null): string => {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return '—';
  }
};

export const msLeft = (iso?: string | null): number =>
  iso ? Math.max(0, new Date(iso).getTime() - Date.now()) : 0;

export const formatCountdown = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
};

export const driverFullName = (driver?: Driver | null): string => {
  const b = driver?.barnameData;
  return `${b?.driverFirstName ?? ''} ${b?.driverLastName ?? ''}`.trim() || 'راننده بدون نام';
};

export const initials = (first?: string, last?: string): string =>
  `${(first ?? '').charAt(0)}${(last ?? '').charAt(0)}`.trim() || 'ر';

export const totalWeight = (loadList: LoadItem[] = []): number =>
  loadList.reduce((sum, item) => sum + (parseFloat(toEnglishDigits(item.Wheight)) || 0), 0);

// نگاشت کد عددی به حرف فارسی پلاک
const CODE_TO_LETTER: Record<number, string> = {
  1: 'الف', 2: 'ب', 3: 'پ', 4: 'ت', 5: 'ث', 6: 'ج', 7: 'چ', 8: 'ح', 9: 'خ',
  10: 'د', 11: 'ذ', 12: 'ر', 13: 'ز', 14: 'ژ', 15: 'س', 16: 'ش', 17: 'ص', 18: 'ض',
  19: 'ط', 20: 'ظ', 21: 'ع', 22: 'غ', 23: 'ف', 24: 'ق', 25: 'ک', 26: 'گ',
  27: 'ل', 28: 'م', 29: 'ن', 30: 'و', 31: 'ه', 32: 'ی',
};

export const plateParts = (b?: Driver['barnameData']) => {
  const t3Code = Number(b?.t3);
  const letter =
    (t3Code >= 1 && t3Code <= 32 ? CODE_TO_LETTER[t3Code] : null) ||
    b?.t3 ||
    '—';

  return {
    left: b?.t1 ?? '—',       // عدد اول (16)
    letter,                    // حرف پلاک (ع) — از t3
    right: b?.t2 ?? '—',      // عدد وسط (32) — از t2
    iran: b?.t4 ?? '—',       // کد ایران (297)
  };
};

export const tehranDayKey = (): string =>
  new Date(Date.now() + 3.5 * 3600 * 1000).toISOString().slice(0, 10);

