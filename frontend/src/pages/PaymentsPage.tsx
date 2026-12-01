import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { ChartCard } from '../components/ChartCard';

const COLORS = ['#0F172A', '#FF9900', '#0EA5E9', '#10B981'];

interface PaymentsData {
  by_payment: { payment_method: string; orders: number; revenue: number; aov: number; share_pct: number; return_rate: number }[];
  by_device: { device: string; orders: number; revenue: number; aov: number; share_pct: number; return_rate: number }[];
  device_payment_matrix: { device: string; payment_method: string; orders: number; revenue: number }[];
}

export const PaymentsPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<PaymentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<PaymentsData>('/api/payments', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Payment Method Distribution" subtitle="Share of orders by payment channel" loading={loading} error={error} empty={!data?.by_payment.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data?.by_payment} dataKey="orders" nameKey="payment_method" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {data?.by_payment.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Device-wise Revenue" subtitle="Revenue across Mobile App, Web & Tablet" loading={loading} error={error} empty={!data?.by_device.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data?.by_device} dataKey="revenue" nameKey="device" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {data?.by_device.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Revenue by Payment Method" subtitle="Total revenue (₹)" loading={loading} error={error} empty={!data?.by_payment.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.by_payment}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="payment_method" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#0F172A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average Order Value by Device & Payment" subtitle="Mean final_price (₹)" loading={loading} error={error} empty={!data?.by_device.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.by_device}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="device" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="aov" name="AOV" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Payment &amp; Device Breakdown</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5">Segment</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Share %</th>
              <th className="px-4 py-2.5">Revenue</th>
              <th className="px-4 py-2.5">AOV</th>
              <th className="px-4 py-2.5">Return Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.by_payment.map((p) => (
              <tr key={p.payment_method} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-semibold">{p.payment_method}</td>
                <td className="px-4 py-2.5">{formatNumber(p.orders)}</td>
                <td className="px-4 py-2.5">{p.share_pct}%</td>
                <td className="px-4 py-2.5 font-medium">{formatINR(p.revenue)}</td>
                <td className="px-4 py-2.5">{formatINR(p.aov)}</td>
                <td className="px-4 py-2.5">{p.return_rate}%</td>
              </tr>
            ))}
            {data?.by_device.map((d) => (
              <tr key={d.device} className="hover:bg-slate-50/70 bg-slate-50/30">
                <td className="px-4 py-2.5 font-semibold text-sky-700">Device: {d.device}</td>
                <td className="px-4 py-2.5">{formatNumber(d.orders)}</td>
                <td className="px-4 py-2.5">{d.share_pct}%</td>
                <td className="px-4 py-2.5 font-medium">{formatINR(d.revenue)}</td>
                <td className="px-4 py-2.5">{formatINR(d.aov)}</td>
                <td className="px-4 py-2.5">{d.return_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
