'use client';

import type { FormikProps } from 'formik';
import type { DriverFormValues } from '../types';

// نگاشت حرف فارسی به کد پلاک (مطابق سامانه)
const LETTER_TO_CODE: Record<string, number> = {
  'الف': 1, 'ب': 2, 'پ': 3, 'ت': 4, 'ث': 5, 'ج': 6, 'چ': 7, 'ح': 8, 'خ': 9,
  'د': 10, 'ذ': 11, 'ر': 12, 'ز': 13, 'ژ': 14, 'س': 15, 'ش': 16, 'ص': 17, 'ض': 18,
  'ط': 19, 'ظ': 20, 'ع': 21, 'غ': 22, 'ف': 23, 'ق': 24, 'ک': 25, 'گ': 26,
  'ل': 27, 'م': 28, 'ن': 29, 'و': 30, 'ه': 31, 'ی': 32,
};

const CODE_TO_LETTER: Record<number, string> = Object.fromEntries(
  Object.entries(LETTER_TO_CODE).map(([k, v]) => [v, k])
);

const VALID_LETTERS = Object.keys(LETTER_TO_CODE);

interface PlateInputProps {
  formik: FormikProps<DriverFormValues>;
}

export default function PlateInput({ formik }: PlateInputProps) {
  // ⚠️ ترتیب سامانه: t1=عدد اول | t3=کد حرف | t2=عدد وسط | t4=کد ایران
  const { t1, t2, t3, t4 } = formik.values;
  const { setFieldValue, setFieldTouched } = formik;

  const displayLetter = CODE_TO_LETTER[Number(t3)] || '';

  const handleLetterChange = (letter: string) => {
    const code = LETTER_TO_CODE[letter];
    if (code) {
      setFieldValue('t3', String(code));
      setFieldTouched('t3', true, false);
    }
  };

  const getError = (field: string) => {
    const touched = formik.touched[field as keyof typeof formik.touched];
    const error = formik.errors[field as keyof typeof formik.errors];
    return touched && typeof error === 'string' ? error : undefined;
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-center">
        <div className="flex items-stretch overflow-hidden rounded-lg border-2 border-slate-800 bg-white shadow-md dark:border-slate-600 dark:bg-slate-900">
          {/* برچسب IR */}
          <div className="flex flex-col items-center justify-center bg-gradient-to-b from-blue-600 to-blue-800 px-2 py-1 text-white">
            <span className="text-[8px] font-bold leading-tight">I.R.</span>
            <span className="text-[10px] font-bold">Iran</span>
          </div>

          {/* عدد اول (t1) */}
          <div className="flex flex-col items-center border-x border-slate-300 px-2 py-1 dark:border-slate-700">
            <input
              type="text"
              inputMode="numeric"
              value={t1}
              onChange={(e) => {
                setFieldValue('t1', e.target.value.replace(/\D/g, '').slice(0, 2));
                setFieldTouched('t1', true, false);
              }}
              placeholder="۱۶"
              className="w-10 text-center text-lg font-bold text-slate-900 outline-none dark:text-white"
              dir="ltr"
            />
            {getError('t1') && <span className="text-[9px] text-rose-500">{getError('t1')}</span>}
          </div>

          {/* حرف پلاک (t3) */}
          <div className="flex flex-col items-center border-x border-slate-300 px-2 py-1 dark:border-slate-700">
            <select
              value={displayLetter}
              onChange={(e) => handleLetterChange(e.target.value)}
              className="w-12 cursor-pointer bg-transparent text-center text-lg font-bold text-slate-900 outline-none dark:text-white"
              dir="rtl"
            >
              <option value="">—</option>
              {VALID_LETTERS.map((letter) => (
                <option key={letter} value={letter}>{letter}</option>
              ))}
            </select>
            {getError('t3') && <span className="text-[9px] text-rose-500">{getError('t3')}</span>}
          </div>

          {/* عدد وسط (t2) */}
          <div className="flex flex-col items-center border-x border-slate-300 px-2 py-1 dark:border-slate-700">
            <input
              type="text"
              inputMode="numeric"
              value={t2}
              onChange={(e) => {
                setFieldValue('t2', e.target.value.replace(/\D/g, '').slice(0, 2));
                setFieldTouched('t2', true, false);
              }}
              placeholder="۳۲"
              className="w-10 text-center text-lg font-bold text-slate-900 outline-none dark:text-white"
              dir="ltr"
            />
            {getError('t2') && <span className="text-[9px] text-rose-500">{getError('t2')}</span>}
          </div>

          {/* کد ایران (t4) */}
          <div className="flex flex-col items-center px-2 py-1">
            <input
              type="text"
              inputMode="numeric"
              value={t4}
              onChange={(e) => {
                setFieldValue('t4', e.target.value.replace(/\D/g, '').slice(0, 3));
                setFieldTouched('t4', true, false);
              }}
              placeholder="۲۹۷"
              className="w-12 text-center text-lg font-bold text-slate-900 outline-none dark:text-white"
              dir="ltr"
            />
            {getError('t4') && <span className="text-[9px] text-rose-500">{getError('t4')}</span>}
          </div>
        </div>
      </div>

      <p className="text-center text-[10px] text-slate-500 dark:text-slate-400">
        پلاک: {t1 || '—'} {displayLetter || '—'} {t2 || '—'} {t4 || '—'}
        {t1 && <span className="mr-2 text-slate-400">(شناسه کامیون: {t1})</span>}
      </p>
    </div>
  );
}