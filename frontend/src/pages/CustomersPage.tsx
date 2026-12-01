import React, { useEffect, useState } from 'react';
import { Users, Repeat, UserCheck, IndianRupee } from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { KpiCard } from '../components/KpiCard';
import { ChartCard } from '../components/ChartCard';

const COLORS = ['#0F172A', '#FF9900', '#0EA5E9', '#10B981', '#6366F1', '#F43F5E'];

interface CustomersData {
  summary: {
    unique_customers: number;
    repeat_customers: number;
    one_time_customers: number;
    avg_orders_per_customer: number;
    avg_customer_spending: number;
    max_customer_spending: number;
  };
  freq_dist: { frequency_bucket: string; customers: number }[];
  spending_dist: { bucket: string; customers: number }[];
  top_customers: { user_id: string; orders: number; total_spent: number; avg_order_value: number; last_purchase: string; first_purchase: string }[];
  rfm_segments: { segment: string; customers: number; avg_recency_days: number; avg_frequency: number; avg_monetary: number; total_revenue: number }[];
}

export const CustomersPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<CustomersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<CustomersData>('/api/customers', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const s = data?.summary;
  const repeatSplit = s ? [
    { name: 'Repeat Customers (2+ orders)', value: s.repeat_customers },
    { name: 'One-Time Customers (1 order)', value: s.one_time_customers },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Unique Customers" value={s ? formatNumber(s.unique_customers) : '—'} icon={<Users className="w-5 h-5" />} accent="navy" />
        <KpiCard title="Repeat Customers" value={s ? formatNumber(s.repeat_customers) : '—'} subtitle={s ? `${((s.repeat_customers / Math.max(1, s.unique_customers)) * 100).toFixed(1)}% of buyers` : ''} icon={<Repeat className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Avg Orders / Customer" value={s ? String(s.avg_orders_per_customer) : '—'} icon={<UserCheck className="w-5 h-5" />} accent="sky" />
        <KpiCard title="Avg Customer Spend" value={s ? formatINR(s.avg_customer_spending) : '—'} subtitle={s ? `Max: ${formatINR(s.max_customer_spending)}` : ''} icon={<IndianRupee className="w-5 h-5" />} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="RFM Customer Segmentation" subtitle="Based on Recency, Frequency & Monetary" loading={loading} error={error} empty={!data?.rfm_segments.length} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.rfm_segments}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="segment" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="customers" name="Customers" fill="#0F172A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="One-Time vs Repeat Customers" subtitle="Calculated from purchase history" loading={loading} error={error} empty={!repeatSplit.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={repeatSplit} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {repeatSplit.map((_, idx) => <Cell key={idx} fill={COLORS[idx]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Purchase Frequency Distribution" subtitle="Orders per customer" loading={loading} error={error} empty={!data?.freq_dist.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.freq_dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="frequency_bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="customers" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Customer Spending Distribution" subtitle="Total lifetime spend per customer" loading={loading} error={error} empty={!data?.spending_dist.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.spending_dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="customers" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Highest Spending Customers</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5">User ID</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Total Spent</th>
              <th className="px-4 py-2.5">Avg Order Value</th>
              <th className="px-4 py-2.5">First Purchase</th>
              <th className="px-4 py-2.5">Last Purchase</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.top_customers.map((c) => (
              <tr key={c.user_id} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-mono font-semibold">{c.user_id}</td>
                <td className="px-4 py-2.5">{c.orders}</td>
                <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{formatINR(c.total_spent)}</td>
                <td className="px-4 py-2.5">{formatINR(c.avg_order_value)}</td>
                <td className="px-4 py-2.5">{c.first_purchase}</td>
                <td className="px-4 py-2.5">{c.last_purchase}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
