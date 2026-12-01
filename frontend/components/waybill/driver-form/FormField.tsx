'use client';

import type { FormikProps } from 'formik';
import { cn, formatMoney, getIn, onlyDigits } from '../utils';

interface FormFieldProps {
  name: string;
  label: string;
  formik: FormikProps<any>;
  type?: string;
  dir?: 'rtl' | 'ltr';
  maxLength?: number;
  placeholder?: string;
  hint?: string;
  format?: 'none' | 'digits' | 'money';
  className?: string;
}

export default function FormField({
  name,
  label,
  formik,
  type = 'text',
  dir = 'rtl',
  maxLength,
  placeholder,
  hint,
  format = 'none',
  className,
}: FormFieldProps) {
  const rawValue = getIn(formik.values, name);
  const error = getIn(formik.errors, name);
  const touched = getIn(formik.touched, name);
  const hasError = Boolean(touched && error);

  const displayValue = format === 'money' ? formatMoney(rawValue) : rawValue == null ? '' : String(rawValue);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (format === 'digits') {
      const digits = onlyDigits(e.target.value);
      formik.setFieldValue(name, maxLength ? digits.slice(0, maxLength) : digits);
      return;
    }
    if (format === 'money') {
      formik.setFieldValue(name, onlyDigits(e.target.value));
      return;
    }
    formik.handleChange(e);
  };

  return (
    <div className={className}>
      <label htmlFor={`f-${name}`} className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <input
        id={`f-${name}`}
        name={name}
        type={format === 'none' ? type : 'text'}
        inputMode={format !== 'none' ? 'numeric' : undefined}
        dir={format !== 'none' ? 'ltr' : dir}
        maxLength={maxLength}
        placeholder={placeholder}
        value={displayValue}
        onChange={handleChange}
        onBlur={formik.handleBlur}
        autoComplete="off"
        className={cn(
          'w-full rounded-lg border bg-slate-100/80 px-3 py-2 text-sm text-slate-900 shadow-inner outline-none transition-all placeholder:text-slate-400 dark:bg-slate-950/80 dark:text-white dark:placeholder:text-slate-500',
          format !== 'none' && 'text-left font-mono tabular-nums',
          hasError
            ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20'
            : 'border-slate-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10'
        )}
      />
      {hint && <p className="mt-1 text-[10px] leading-4 text-amber-600 dark:text-amber-400">{hint}</p>}
      {hasError && (
        <p data-error="true" className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
          {String(error)}
        </p>
      )}
    </div>
  );
}