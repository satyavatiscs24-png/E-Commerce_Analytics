import React from 'react';
import { AlertCircle, Loader2, Inbox } from 'lucide-react';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  loading?: boolean;
  error?: string | null;
  empty?: boolean;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  loading,
  error,
  empty,
  rightSlot,
  children,
  className = '',
}) => {
  return (
    <div className={`bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col ${className}`}>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
          {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
        </div>
        {rightSlot}
      </div>

      <div className="flex-1 min-h-[260px] flex flex-col justify-center">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#FF9900] mb-2" />
            <span className="text-xs font-medium">Querying 1M records via DuckDB...</span>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-12 text-rose-500 text-center px-4">
            <AlertCircle className="w-7 h-7 mb-2" />
            <span className="text-xs font-medium">{error}</span>
          </div>
        ) : empty ? (
          <div className="flex flex-col items-center justify-center py-12 text-slate-400">
            <Inbox className="w-7 h-7 mb-2" />
            <span className="text-xs font-medium">No matching records for the current filters.</span>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};
