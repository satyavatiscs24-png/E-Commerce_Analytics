import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { ChartCard } from '../components/ChartCard';

interface HistoricalData {
  yearly: { year: number; revenue: number; orders: number; aov: number; yoy_revenue_growth: number | null; yoy_orders_growth: number | null }[];
  monthly: { month_key: string; year: number; month: number; revenue: number; orders: number; mom_revenue_growth: number | null }[];
  quarterly: { quarter: string; revenue: number; orders: number }[];
  daily_dow: { day_name: string; orders: number; revenue: number; aov: number }[];
  cagr: { applicable: boolean; cagr_percent: number | null; note: string };
  dataset_scope_note: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const HistoricalPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<HistoricalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<HistoricalData>('/api/historical', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const years = Array.from(new Set(data?.monthly.map((m) => m.year) || [])).sort();
  const maxMonthRev = Math.max(...(data?.monthly.map((m) => m.revenue) || [1]));
  const monthLookup = new Map(data?.monthly.map((m) => [`${m.year}-${m.month}`, m]) || []);

  return (
    <div className="space-y-6">
      {data && (
        <div className="bg-amber-50 border border-amber-200/80 rounded-2xl p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-[#FF9900] shrink-0 mt-0.5" />
          <div className="text-xs text-slate-700 space-y-1">
            <p className="font-semibold text-[#0F172A]">Dataset Growth vs. Corporate Financials</p>
            <p>{data.dataset_scope_note}</p>
            <p className="text-slate-600">
              <strong>CAGR Status:</strong> {data.cagr.applicable ? `${data.cagr.cagr_percent}% — ` : ''}{data.cagr.note}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Year-wise Performance &amp; YoY Growth</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5 rounded-l-lg">Year</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Revenue</th>
              <th className="px-4 py-2.5">AOV</th>
              <th className="px-4 py-2.5">YoY Revenue Growth</th>
              <th className="px-4 py-2.5 rounded-r-lg">YoY Orders Growth</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.yearly.map((y) => (
              <tr key={y.year} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-semibold">{y.year}</td>
                <td className="px-4 py-3">{formatNumber(y.orders)}</td>
                <td className="px-4 py-3 font-medium">{formatINR(y.revenue)}</td>
                <td className="px-4 py-3">{formatINR(y.aov)}</td>
                <td className="px-4 py-3">
                  {y.yoy_revenue_growth === null ? (
                    <span className="text-slate-400">Baseline</span>
                  ) : (
                    <span className={y.yoy_revenue_growth >= 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                      {y.yoy_revenue_growth >= 0 ? '+' : ''}{y.yoy_revenue_growth}%
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {y.yoy_orders_growth === null ? (
                    <span className="text-slate-400">Baseline</span>
                  ) : (
                    <span className={y.yoy_orders_growth >= 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>
                      {y.yoy_orders_growth >= 0 ? '+' : ''}{y.yoy_orders_growth}%
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Monthly Revenue & MoM Trend" subtitle="Extracted from purchase_date" loading={loading} error={error} empty={!data?.monthly.length}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data?.monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="month_key" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Line type="monotone" dataKey="revenue" stroke="#FF9900" strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Year-wise Revenue Comparison" subtitle="Annual revenue bars" loading={loading} error={error} empty={!data?.yearly.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.yearly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="year" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#0F172A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <ChartCard title="Monthly Revenue Heatmap" subtitle="Year × Month intensity matrix" loading={loading} error={error} empty={!data?.monthly.length}>
        <div className="overflow-x-auto">
          <div className="min-w-[700px]">
            <div className="grid grid-cols-13 gap-1.5 text-[11px] font-semibold text-slate-500 mb-2">
              <div>Year</div>
              {MONTHS.map((m) => <div key={m} className="text-center">{m}</div>)}
            </div>
            {years.map((yr) => (
              <div key={yr} className="grid grid-cols-13 gap-1.5 mb-1.5 items-center">
                <div className="text-xs font-bold text-[#0F172A]">{yr}</div>
                {MONTHS.map((mName, idx) => {
                  const cell = monthLookup.get(`${yr}-${idx + 1}`);
                  const intensity = cell ? Math.max(0.15, cell.revenue / maxMonthRev) : 0;
                  return (
                    <div
                      key={mName}
                      title={cell ? `${yr} ${mName}: ${formatINR(cell.revenue)} (${formatNumber(cell.orders)} orders)` : 'No data'}
                      style={{
                        backgroundColor: cell ? `rgba(255, 153, 0, ${intensity.toFixed(2)})` : '#F1F5F9',
                      }}
                      className="h-10 rounded-lg flex items-center justify-center text-[10px] font-semibold text-[#0F172A] border border-slate-200/50 transition-transform hover:scale-105"
                    >
                      {cell ? `${(cell.revenue / 1e7).toFixed(1)}Cr` : '—'}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </ChartCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Quarterly Sales Performance" subtitle="Revenue & orders by quarter" loading={loading} error={error} empty={!data?.quarterly.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.quarterly}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="quarter" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Legend />
              <Bar dataKey="revenue" name="Revenue" fill="#0F172A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Day-of-Week Order Pattern" subtitle="Order volume by weekday" loading={loading} error={error} empty={!data?.daily_dow.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.daily_dow}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="day_name" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="orders" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};
