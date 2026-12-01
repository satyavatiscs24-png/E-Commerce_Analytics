import React, { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { ChartCard } from '../components/ChartCard';

interface GeographyData {
  by_location: { location: string; orders: number; revenue: number; aov: number; avg_rating: number; avg_shipping_days: number; return_rate: number }[];
  popular_categories: { location: string; category: string; orders: number; revenue: number }[];
  mapping_note: string;
}

export const GeographyPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<GeographyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<GeographyData>('/api/geography', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  return (
    <div className="space-y-6">
      {data && (
        <div className="bg-sky-50 border border-sky-200/80 rounded-2xl p-4 flex items-start gap-3">
          <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
          <p className="text-xs text-slate-700">{data.mapping_note}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Revenue by Location" subtitle="Ranked city revenue (₹)" loading={loading} error={error} empty={!data?.by_location.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_location} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="location" width={85} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#0F172A" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average Order Value by Location" subtitle="Mean final_price per city (₹)" loading={loading} error={error} empty={!data?.by_location.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_location}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="location" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="aov" name="AOV" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Regional Performance Comparison</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5">Location</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Revenue</th>
              <th className="px-4 py-2.5">AOV</th>
              <th className="px-4 py-2.5">Avg Rating</th>
              <th className="px-4 py-2.5">Avg Shipping</th>
              <th className="px-4 py-2.5">Return Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.by_location.map((l) => (
              <tr key={l.location} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-semibold">{l.location}</td>
                <td className="px-4 py-3">{formatNumber(l.orders)}</td>
                <td className="px-4 py-3 font-semibold">{formatINR(l.revenue)}</td>
                <td className="px-4 py-3">{formatINR(l.aov)}</td>
                <td className="px-4 py-3">{l.avg_rating} ★</td>
                <td className="px-4 py-3">{l.avg_shipping_days} days</td>
                <td className="px-4 py-3">{l.return_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
