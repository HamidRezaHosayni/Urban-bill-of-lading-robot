'use client';

import { cn } from '@/components/waybill/utils';

const LETTERS: Record<string, string> = {
  '1': 'الف', '2': 'ب', '3': 'پ', '4': 'ت', '5': 'ث', '6': 'ج', '7': 'چ',
  '8': 'ح', '9': 'خ', '10': 'د', '11': 'ذ', '12': 'ر', '13': 'ز', '14': 'ژ',
  '15': 'س', '16': 'ش', '17': 'ص', '18': 'ض', '19': 'ط', '20': 'ظ', '21': 'ع',
  '22': 'غ', '23': 'ف', '24': 'ق', '25': 'ک', '26': 'گ', '27': 'ل', '28': 'م',
  '29': 'ن', '30': 'و', '31': 'ه', '32': 'ی',
};

const resolveLetter = (value?: string | number | null) => {
  const v = String(value ?? '').trim();
  if (!v) return '';
  return LETTERS[v] ?? v;
};

export interface PlateParts {
  t1?: string | null;   // دو رقم اول
  t2?: string | null;   // کد ایران
  t3?: string | null;   // حرف (کد یا متن)
  t4?: string | null;   // سه رقم
}

interface PlatePickerProps {
  plate?: PlateParts;
  text?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export default function PlatePicker({ plate, text, size = 'sm', className }: PlatePickerProps) {
  const hasParts = Boolean(plate && (plate.t1 || plate.t4));
  const letter = resolveLetter(plate?.t3);

  const isEmpty = !text && !hasParts;
  if (isEmpty) {
    return <span className={cn('text-[11px] text-slate-400', className)}>—</span>;
  }

  const height = size === 'md' ? 'h-9' : 'h-7';
  const font = size === 'md' ? 'text-[13px]' : 'text-[11px]';

  return (
    <span
      dir="ltr"
      title="پلاک خودرو"
      className={cn(
        'inline-flex shrink-0 items-stretch overflow-hidden rounded-md border border-slate-400/80',
        'bg-gradient-to-b from-white to-slate-100 text-slate-900',
        'shadow-[inset_0_1px_0_#fff,0_2px_5px_-2px_rgba(15,23,42,0.45)]',
        height, className
      )}
    >
      {/* نوار آبی سمت چپ */}
      <span className="flex w-4 flex-col items-center justify-center bg-gradient-to-b from-blue-700 to-blue-900 text-[6px] font-bold leading-tight text-white">
        <span>I.R.</span>
      </span>

      {text ? (
        <span className={cn('flex items-center px-2 font-mono font-bold tabular-nums', font)}>
          {text}
        </span>
      ) : (
        <span className={cn('flex items-center gap-1.5 px-2 font-mono font-bold tabular-nums', font)}>
          <span>{plate?.t1 || '--'}</span>
          <span className="rounded-sm bg-slate-900/5 px-1 font-sans">{letter || '?'}</span>
          <span>{plate?.t4 || '---'}</span>
          <span className="border-l border-slate-400 pl-1.5 text-[10px] opacity-80">
            {plate?.t2 || '--'}
          </span>
        </span>
      )}
    </span>
  );
}

export { PlatePicker as PlateBadge, resolveLetter as resolvePlateLetter };