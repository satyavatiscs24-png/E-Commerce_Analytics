import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';
import { ChartCard } from '../components/ChartCard';

interface ProductsData {
  by_category: { category: string; orders: number; revenue: number; avg_price: number; avg_final_price: number; avg_rating: number; avg_stock: number; total_stock: number; return_rate: number }[];
  by_subcategory: { category: string; subcategory: string; orders: number; revenue: number; avg_final_price: number; avg_rating: number; return_rate: number }[];
  top_products: { product_id: string; category: string; subcategory: string; brand: string; orders: number; revenue: number; avg_price: number; avg_rating: number }[];
  top_brands: { brand: string; orders: number; revenue: number; avg_price: number; avg_rating: number; return_rate: number }[];
  rating_dist: { rating_bucket: string; count: number }[];
}

export const ProductsPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<ProductsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiGet<ProductsData>('/api/products', filters)
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard title="Revenue & Orders by Category" subtitle="Category-level performance" loading={loading} error={error} empty={!data?.by_category.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" name="Revenue" fill="#0F172A" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Revenue by Subcategory" subtitle="All 16 product subcategories" loading={loading} error={error} empty={!data?.by_subcategory.length}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={data?.by_subcategory} layout="vertical" margin={{ left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis type="number" tickFormatter={(v) => `₹${(v / 1e7).toFixed(0)}Cr`} tick={{ fontSize: 10 }} />
              <YAxis type="category" dataKey="subcategory" width={85} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Bar dataKey="revenue" fill="#FF9900" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ChartCard title="Product Rating Distribution" subtitle="Order count by rating band" loading={loading} error={error} empty={!data?.rating_dist.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.rating_dist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="rating_bucket" tick={{ fontSize: 11 }} />
              <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatNumber(v)} />
              <Bar dataKey="count" fill="#0EA5E9" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Average Price vs Final Price" subtitle="By category (₹)" loading={loading} error={error} empty={!data?.by_category.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatINR(v)} />
              <Legend />
              <Bar dataKey="avg_price" name="List Price" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              <Bar dataKey="avg_final_price" name="Final Price" fill="#FF9900" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Category Return Rate (%)" subtitle="Percentage of returned orders" loading={loading} error={error} empty={!data?.by_category.length}>
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={data?.by_category}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 'auto']} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => `${v}%`} />
              <Bar dataKey="return_rate" name="Return Rate %" fill="#F43F5E" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
        <h3 className="text-base font-semibold text-[#0F172A] mb-3">Category Summary (Orders, Stock &amp; Ratings)</h3>
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Orders</th>
              <th className="px-4 py-2.5">Revenue</th>
              <th className="px-4 py-2.5">Avg Stock</th>
              <th className="px-4 py-2.5">Total Stock</th>
              <th className="px-4 py-2.5">Avg Rating</th>
              <th className="px-4 py-2.5">Return Rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.by_category.map((c) => (
              <tr key={c.category} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-semibold">{c.category}</td>
                <td className="px-4 py-3">{formatNumber(c.orders)}</td>
                <td className="px-4 py-3 font-medium">{formatINR(c.revenue)}</td>
                <td className="px-4 py-3">{c.avg_stock}</td>
                <td className="px-4 py-3">{formatNumber(c.total_stock)}</td>
                <td className="px-4 py-3">{c.avg_rating} ★</td>
                <td className="px-4 py-3">{c.return_rate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
          <h3 className="text-base font-semibold text-[#0F172A] mb-3">Top 10 Products by Revenue</h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2">Product ID</th>
                <th className="px-3 py-2">Category</th>
                <th className="px-3 py-2">Brand</th>
                <th className="px-3 py-2">Orders</th>
                <th className="px-3 py-2">Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.top_products.map((p) => (
                <tr key={p.product_id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-mono font-semibold">{p.product_id}</td>
                  <td className="px-3 py-2.5">{p.category} / {p.subcategory}</td>
                  <td className="px-3 py-2.5">{p.brand}</td>
                  <td className="px-3 py-2.5">{formatNumber(p.orders)}</td>
                  <td className="px-3 py-2.5 font-semibold text-[#0F172A]">{formatINR(p.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs overflow-x-auto">
          <h3 className="text-base font-semibold text-[#0F172A] mb-3">Top 10 Brands by Revenue</h3>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-500 uppercase">
              <tr>
                <th className="px-3 py-2">Brand</th>
                <th className="px-3 py-2">Orders</th>
                <th className="px-3 py-2">Revenue</th>
                <th className="px-3 py-2">Avg Rating</th>
                <th className="px-3 py-2">Return %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.top_brands.map((b) => (
                <tr key={b.brand} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold">{b.brand}</td>
                  <td className="px-3 py-2.5">{formatNumber(b.orders)}</td>
                  <td className="px-3 py-2.5 font-semibold">{formatINR(b.revenue)}</td>
                  <td className="px-3 py-2.5">{b.avg_rating} ★</td>
                  <td className="px-3 py-2.5">{b.return_rate}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
