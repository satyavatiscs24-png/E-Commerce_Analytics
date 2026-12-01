import React, { useEffect, useState } from 'react';
import {
  ShoppingBag, IndianRupee, Receipt, Users, Package, Star, RotateCcw, Truck, Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer, LineChart, Line, AreaChart, Area, BarChart, Bar,
  PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { KpiCard } from '../components/KpiCard';
import { ChartCard } from '../components/ChartCard';

const COLORS = ['#0F172A', '#FF9900', '#0EA5E9', '#10B981', '#6366F1', '#F43F5E'];

interface OverviewData {
  kpis: {
    total_orders: number;
    total_revenue: number;
    avg_order_value: number;
    unique_customers: number;
    unique_products: number;
    avg_rating: number;
    return_rate: number;
    avg_shipping_days: number;
  };
  time_series: { period: string; revenue: number; orders: number }[];
  by_category: { category: string; revenue: number; orders: number; aov: number }[];
  by_delivery: { status: string; count: number; percentage: number }[];
  top_brands: { brand: string; revenue: number; orders: number }[];
  by_payment: { payment_method: string; orders: number; revenue: number; percentage: number }[];
  returns_comparison: { status: string; orders: number; revenue: number; percentage: number }[];
  insights: string[];
}

export const OverviewPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiGet<OverviewData>('/api/overview', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const k = data?.kpis;

  return (
    <div className="space-y-6">
      {/* 8 Executive KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Total Orders" value={k ? formatNumber(k.total_orders) : '—'} subtitle="Records matching filters" icon={<ShoppingBag className="w-5 h-5" />} accent="navy" />
        <KpiCard title="Total Revenue" value={k ? formatINR(k.total_revenue) : '—'} subtitle="Net final_price sum" icon={<IndianRupee className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Avg Order Value" value={k ? formatINR(k.avg_order_value) : '—'} subtitle="Mean final_price per order" icon={<Receipt className="w-5 h-5" />} accent="sky" />
        <KpiCard title="Unique Customers" value={k ? formatNumber(k.unique_customers) : '—'} subtitle="Distinct user_id count" icon={<Users className="w-5 h-5" />} accent="emerald" />
        <KpiCard title="Unique Products" value={k ? formatNumber(k.unique_products) : '—'} subtitle="Distinct product_id count" icon={<Package className="w-5 h-5" />} accent="navy" />
        <KpiCard title="Avg Product Rating" value={k ? `${k.avg_rating} / 5.0` : '—'} subtitle="Customer review score" icon={<Star className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Return Rate" value={k ? `${k.return_rate}%` : '—'} subtitle="is_returned = True share" icon={<RotateCcw className="w-5 h-5" />} accent="rose" />
        <KpiCard title="Avg Shipping Time" value={k ? `${k.avg_shipping_days} days` : '—'} subtitle="Mean delivery duration" icon={<Truck className="w-5 h-5" />} accent="sky" />
      </div>

      {/* Auto-generated Insights */}
      {data && data.insights.length > 0 && (
        <div className="bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white rounded-2xl p-5 shadow-sm border border-slate-800">
          <div className="flex items-center gap-2 text-[#FF9900] text-xs font-bold uppercase tracking-wider mb-2.5">
            <Sparkles className="w-4 h-4" />
            Automated Dataset Insights
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.insights.map((ins, i) => (
              <div key={i} className="text-xs text-slate-200 bg-white/5 rounded-xl px-3.5 py-2.5 border border-white/10">
                {ins}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Revenue Over Time" subtitle="Monthly net revenue (₹)" loading={loading} error={error} empty={!data?.time_series.length}>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={data?.time_series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [formatINR(v), 'Revenue']} />
              <Line type="monotone" dataKey="revenue" stroke="#FF9900" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Orders Over Time" subtitle="Monthly order volume" loading={loading} error={error} empty={!data?.time_series.length}>
          <ResponsiveContainer width="100%" height={280}>
            <AreaChart data={data?.time_series}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="period" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [formatNumber(v), 'Orders']} />
              <Area type="monotone" dataKey="orders" stroke="#0F172A" fill="#0F172A" fillOpacity={0.12} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Revenue by Category" subtitle="Total revenue across categories" loading={loading} error={error} empty={!data?.by_category.length} className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [formatINR(v), 'Revenue']} />
              <Bar dataKey="revenue" fill="#0F172A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Delivery Status Distribution" subtitle="Share of orders by status" loading={loading} error={error} empty={!data?.by_delivery.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data?.by_delivery} dataKey="count" nameKey="status" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {data?.by_delivery.map((_, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Charts Row 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Top 10 Brands by Revenue" subtitle="Ranked by net revenue" loading={loading} error={error} empty={!data?.top_brands.length}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.top_brands} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="brand" width={70} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [formatINR(v), 'Revenue']} />
              <Bar dataKey="revenue" fill="#FF9900" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Payment Method Distribution" subtitle="Orders by payment channel" loading={loading} error={error} empty={!data?.by_payment.length}>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie data={data?.by_payment} dataKey="orders" nameKey="payment_method" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {data?.by_payment.map((_, idx) => (
                  <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Returns vs Non-Returns" subtitle="Order return comparison" loading={loading} error={error} empty={!data?.returns_comparison.length}>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={data?.returns_comparison}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="status" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => [formatNumber(v), 'Orders']} />
              <Bar dataKey="orders" radius={[8, 8, 0, 0]}>
                {data?.returns_comparison.map((entry, idx) => (
                  <Cell key={idx} fill={entry.status === 'Returned' ? '#F43F5E' : '#10B981'} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};
