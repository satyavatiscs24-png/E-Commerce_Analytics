import React, { useEffect, useState } from 'react';
import { Truck, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import {
  ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { KpiCard } from '../components/KpiCard';
import { ChartCard } from '../components/ChartCard';

const COLORS = ['#10B981', '#FF9900', '#0EA5E9', '#F43F5E'];

interface DeliveryData {
  summary: {
    total_orders: number;
    avg_shipping_days: number;
    delivered_orders: number;
    delayed_orders: number;
    in_transit_orders: number;
    status_returned_orders: number;
    is_returned_orders: number;
    return_rate: number;
  };
  status_dist: { status: string; orders: number; percentage: number }[];
  shipping_hist: { days: number; orders: number; return_rate: number }[];
  by_category: { category: string; avg_shipping_days: number; orders: number; returned_orders: number; return_rate: number; delay_rate: number }[];
  by_location: { location: string; avg_shipping_days: number; orders: number; return_rate: number; delay_rate: number }[];
  top_sellers_delivery: { seller_id: string; orders: number; avg_shipping_days: number; seller_rating: number; return_rate: number; on_time_delivered_rate: number }[];
}

export const DeliveryPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<DeliveryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<DeliveryData>('/api/delivery', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard title="Avg Shipping Time" value={s ? `${s.avg_shipping_days} days` : '—'} icon={<Truck className="w-5 h-5" />} accent="sky" />
        <KpiCard title="Delivered Orders" value={s ? formatNumber(s.delivered_orders) : '—'} subtitle="delivery_status = Delivered" icon={<CheckCircle2 className="w-5 h-5" />} accent="emerald" />
        <KpiCard title="Delayed Orders" value={s ? formatNumber(s.delayed_orders) : '—'} subtitle={s ? `In Transit: ${formatNumber(s.in_transit_orders)}` : ''} icon={<Clock className="w-5 h-5" />} accent="orange" />
        <KpiCard title="Returned Orders" value={s ? formatNumber(s.is_returned_orders) : '—'} subtitle={s ? `Return Rate: ${s.return_rate}% (is_returned)` : ''} icon={<RotateCcw className="w-5 h-5" />} accent="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Delivery Status Distribution" subtitle="Analyzed from delivery_status column" loading={loading} error={error} empty={!data?.status_dist.length}>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie data={data?.status_dist} dataKey="orders" nameKey="status" innerRadius={55} outerRadius={90} paddingAngle={3}>
                {data?.status_dist.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Shipping Time Distribution (Days)" subtitle="Order volume by shipping_time_days" loading={loading} error={error} empty={!data?.shipping_hist.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.shipping_hist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="days" tickFormatter={(v) => `${v}d`} tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="orders" name="Orders" fill="#0F172A" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Category Return Rate vs Delay Rate (%)" subtitle="is_returned vs delivery_status = Delayed" loading={loading} error={error} empty={!data?.by_category.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => `${v}%`} />
              <Legend />
              <Bar dataKey="return_rate" name="Return Rate %" fill="#F43F5E" radius={[6, 6, 0, 0]} />
              <Bar dataKey="delay_rate" name="Delay Rate %" fill="#FF9900" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Return Rate by Location (%)" subtitle="Regional return comparison" loading={loading} error={error} empty={!data?.by_location.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_location}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="location" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => `${v}%`} />
              <Bar dataKey="return_rate" name="Return Rate %" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  );
};
