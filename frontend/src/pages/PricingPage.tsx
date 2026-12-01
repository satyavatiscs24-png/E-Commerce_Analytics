import React, { useEffect, useState } from 'react';
import { Tag, Percent, IndianRupee, TrendingDown } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, ScatterChart, Scatter, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { KpiCard } from '../components/KpiCard';
import { ChartCard } from '../components/ChartCard';

interface PricingData {
  summary: {
    avg_price: number;
    avg_final_price: number;
    avg_discount_pct: number;
    avg_discount_amount: number;
    total_discount_given: number;
  };
  discount_dist: { bucket: string; orders: number; revenue: number; avg_rating: number; avg_final_price: number }[];
  by_category: { category: string; avg_price: number; avg_final_price: number; avg_discount_pct: number }[];
  scatter_sample: { price: number; final_price: number; discount: number; rating: number; category: string }[];
}

export const PricingPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<PricingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<PricingData>('/api/pricing', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Avg List Price" value={s ? formatINR(s.avg_price) : '—'} icon={<Tag className="w-5 h-5" />} accent="navy" />
        <KpiCard title="Avg Final Price" value={s ? formatINR(s.avg_final_price) : '—'} icon={<IndianRupee className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Avg Discount %" value={s ? `${s.avg_discount_pct}%` : '—'} icon={<Percent className="w-5 h-5" />} accent="sky" />
        <KpiCard title="Avg Discount Saved" value={s ? formatINR(s.avg_discount_amount) : '—'} subtitle={s ? `Total: ${formatINR(s.total_discount_given)}` : ''} icon={<TrendingDown className="w-5 h-5" />} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Revenue by Discount Range" subtitle="Discount distribution & revenue impact" loading={loading} error={error} empty={!data?.discount_dist.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.discount_dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number, name: string) => name === 'Orders' ? formatNumber(v) : formatINR(v)} />
              <Legend />
              <Bar dataKey="revenue" name="Revenue" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category-wise Price vs Final Price" subtitle="Mean list price vs discounted price" loading={loading} error={error} empty={!data?.by_category.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Legend />
              <Bar dataKey="avg_price" name="Avg Price" fill="#0F172A" radius={[6, 6, 0, 0]} />
              <Bar dataKey="avg_final_price" name="Avg Final Price" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Price vs Final Price (Scatter)" subtitle="Reproducible 250-order reservoir sample" loading={loading} error={error} empty={!data?.scatter_sample.length}>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" dataKey="price" name="List Price" tick={{ fontSize: 11 }} />
              <YAxis type="number" dataKey="final_price" name="Final Price" tick={{ fontSize: 11 }} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v: number) => formatINR(v)} />
              <Scatter name="Orders" data={data?.scatter_sample} fill="#FF9900" fillOpacity={0.65} />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Discount % vs Product Rating" subtitle="Does higher discounting affect ratings?" loading={loading} error={error} empty={!data?.scatter_sample.length}>
          <ResponsiveContainer width="100%" height={280}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" dataKey="discount" name="Discount %" unit="%" tick={{ fontSize: 11 }} />
              <YAxis type="number" dataKey="rating" name="Rating" domain={[1, 5]} tick={{ fontSize: 11 }} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} />
              <Scatter name="Orders" data={data?.scatter_sample} fill="#0F172A" fillOpacity={0.55} />
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};
