import type { LucideIcon } from 'lucide-react';

interface FormSectionProps {
  title: string;
  icon: LucideIcon;
  iconColor: string;
  badge?: string | number;
  children: React.ReactNode;
}

export default function FormSection({ title, icon: Icon, iconColor, badge, children }: FormSectionProps) {
  return (
    <section className="rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-4 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
      <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
        <Icon className={`h-5 w-5 ${iconColor}`} />
        {title}
        {badge !== undefined && (
          <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">
            {badge}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}