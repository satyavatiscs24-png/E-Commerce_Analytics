import React, { useEffect, useState } from 'react';
import { Store, Star, IndianRupee, ShoppingBag } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { KpiCard } from '../components/KpiCard';
import { ChartCard } from '../components/ChartCard';

interface SellersData {
  summary: { total_sellers: number; avg_seller_rating: number; avg_revenue_per_seller: number; avg_orders_per_seller: number };
  top_by_revenue: { seller_id: string; orders: number; revenue: number; seller_rating: number; avg_shipping_days: number; returned_orders: number; return_rate: number }[];
  top_by_orders: { seller_id: string; orders: number; revenue: number; seller_rating: number; return_rate: number }[];
  rating_dist: { rating_bucket: string; orders: number; return_rate: number }[];
}

export const SellersPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<SellersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<SellersData>('/api/sellers', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Unique Sellers" value={s ? formatNumber(s.total_sellers) : '—'} icon={<Store className="w-5 h-5" />} accent="navy" />
        <KpiCard title="Avg Seller Rating" value={s ? `${s.avg_seller_rating} / 5.0` : '—'} icon={<Star className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Avg Revenue / Seller" value={s ? formatINR(s.avg_revenue_per_seller) : '—'} icon={<IndianRupee className="w-5 h-5" />} accent="emerald" />
        <KpiCard title="Avg Orders / Seller" value={s ? String(s.avg_orders_per_seller) : '—'} icon={<ShoppingBag className="w-5 h-5" />} accent="sky" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Top 15 Sellers by Revenue" subtitle="Highest-grossing marketplace sellers" loading={loading} error={error} empty={!data?.top_by_revenue.length}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.top_by_revenue}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="seller_id" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e5).toFixed(0)}L`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#0F172A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Seller Rating Distribution" subtitle="Orders across seller rating bands" loading={loading} error={error} empty={!data?.rating_dist.length}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.rating_dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="rating_bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="orders" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Seller Performance Leaderboard (Top 15 by Revenue)</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5">Rank</th>
              <th className="px-4 py-2.5">Seller ID</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Revenue</th>
              <th className="px-4 py-2.5">Seller Rating</th>
              <th className="px-4 py-2.5">Avg Shipping</th>
              <th className="px-4 py-2.5">Returns</th>
              <th className="px-4 py-2.5">Return Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.top_by_revenue.map((r, i) => (
              <tr key={r.seller_id} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-bold text-[#FF9900]">#{i + 1}</td>
                <td className="px-4 py-2.5 font-mono font-semibold">{r.seller_id}</td>
                <td className="px-4 py-2.5">{formatNumber(r.orders)}</td>
                <td className="px-4 py-2.5 font-semibold">{formatINR(r.revenue)}</td>
                <td className="px-4 py-2.5">{r.seller_rating} ★</td>
                <td className="px-4 py-2.5">{r.avg_shipping_days} days</td>
                <td className="px-4 py-2.5">{formatNumber(r.returned_orders)}</td>
                <td className="px-4 py-2.5">{r.return_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
