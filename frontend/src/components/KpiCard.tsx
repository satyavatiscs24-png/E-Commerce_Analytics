import React from 'react';

interface KpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'orange' | 'navy' | 'emerald' | 'rose' | 'sky';
}

const ACCENT_MAP = {
  orange: 'bg-amber-50 text-[#FF9900] border-amber-200/60',
  navy: 'bg-slate-100 text-[#0F172A] border-slate-200/80',
  emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200/60',
  rose: 'bg-rose-50 text-rose-600 border-rose-200/60',
  sky: 'bg-sky-50 text-sky-600 border-sky-200/60',
};

export const KpiCard: React.FC<KpiCardProps> = ({ title, value, subtitle, icon, accent = 'navy' }) => {
  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">{title}</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tracking-tight truncate">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>
        <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${ACCENT_MAP[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};
