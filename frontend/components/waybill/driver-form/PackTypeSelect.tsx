'use client';

import { useEffect, useState } from 'react';
import { PACK_TYPES } from './packTypeUtils';

interface PackTypeSelectProps {
  label: string;
  value: string;
  onChange: (packTypeId: string, packTypeName: string) => void;
  placeholder?: string;
  error?: string;
}

export default function PackTypeSelect({
  label,
  value,
  onChange,
  placeholder = 'انتخاب نوع بسته‌بندی...',
  error,
}: PackTypeSelectProps) {
  const [internalValue, setInternalValue] = useState(value || '');

  useEffect(() => {
    setInternalValue(value || '');
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    const selected = PACK_TYPES.find((p) => String(p.id) === id);
    setInternalValue(id);
    onChange(id, selected?.name || '');
  };

  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
        {label}
      </label>
      <select
        value={internalValue}
        onChange={handleChange}
        className={`w-full cursor-pointer rounded-lg border bg-white px-3 py-2 text-sm outline-none transition-colors dark:bg-slate-900 dark:text-white ${
          error
            ? 'border-rose-500 focus:border-rose-500'
            : 'border-slate-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10'
        }`}
        dir="rtl"
      >
        <option value="">{placeholder}</option>
        {PACK_TYPES.map((pack) => (
          <option key={pack.id} value={pack.id}>
            {pack.name}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
    </div>
  );
}