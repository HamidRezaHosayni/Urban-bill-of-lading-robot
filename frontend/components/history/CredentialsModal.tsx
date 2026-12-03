'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { HistoryDriver } from './types';

interface CredentialsModalProps {
  driver: HistoryDriver;
  onClose: () => void;
  onSaved: () => void;
}

export default function CredentialsModal({ driver, onClose, onSaved }: CredentialsModalProps) {
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const fullName = `${driver.firstName} ${driver.lastName}`.trim() || 'راننده';
  const valid = password.length >= 6;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !saving) onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    inputRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, saving]);

  const handleSave = async () => {
    if (!valid || saving) return;
    setSaving(true);
    try {
      await api.put(`/driver/${driver._id}`, { password });
      toast.success('رمز سامانه راننده به‌روزرسانی شد.');
      onSaved();
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'ذخیره رمز ممکن نشد.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="drv-fade fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !saving) onClose(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="cred-modal-title"
    >
      <div className="drv-pop w-full max-w-md rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-5 shadow-2xl dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg">
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h3 id="cred-modal-title" className="text-base font-bold text-slate-900 dark:text-white">
                اصلاح رمز سامانه
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{fullName}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="بستن"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          این رمز برای ورود ربات و خواندن تاریخچه از سامانه مرکزی استفاده می‌شود.
          اگر پیام «کد ملی یا رمز عبور اشتباه است» دیدید، رمز صحیح سامانه را اینجا وارد کنید.
        </p>

        <div className="space-y-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
              کد ملی (نام کاربری سامانه)
            </label>
            <input
              type="text" value={driver.nationalCode} readOnly dir="ltr"
              className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-left font-mono text-sm text-slate-500 outline-none dark:border-white/10 dark:bg-slate-950 dark:text-slate-400"
            />
          </div>

          <div>
            <label htmlFor="drv-gov-pass" className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-200">
              رمز عبور جدید سامانه
            </label>
            <div className="relative">
              <input
                id="drv-gov-pass" ref={inputRef}
                type={showPass ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSave(); }}
                placeholder="حداقل ۶ کاراکتر"
                dir="ltr"
                autoComplete="new-password"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 pr-10 text-left text-sm text-slate-900 outline-none transition-colors focus:border-blue-500 dark:border-white/10 dark:bg-slate-950 dark:text-white"
              />
              <button type="button" onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'مخفی کردن رمز' : 'نمایش رمز'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 transition-colors hover:text-slate-600 dark:hover:text-slate-200">
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {password.length > 0 && !valid && (
              <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">رمز باید حداقل ۶ کاراکتر باشد.</p>
            )}
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={saving}
            className="cursor-pointer rounded-lg bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            انصراف
          </button>
          <button type="button" onClick={handleSave} disabled={!valid || saving}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-t border-blue-300/60 border-b-4 border-b-blue-800 bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-b-blue-950">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            ذخیره رمز
          </button>
        </div>
      </div>
    </div>
  );
}