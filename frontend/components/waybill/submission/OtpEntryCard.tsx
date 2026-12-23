'use client';

import type { Driver } from '../types';
import OtpInlineForm from './OtpInlineForm';

export default function OtpEntryCard({ driver, onDone }: { driver: Driver; onDone?: () => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-teal-200 border-b-4 border-b-teal-300 bg-white shadow-sm dark:border-teal-500/25 dark:border-b-teal-950 dark:bg-slate-900/80">
      <OtpInlineForm driver={driver} onDone={onDone} />
    </div>
  );
}