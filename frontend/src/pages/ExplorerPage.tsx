import React, { useEffect, useState } from 'react';
import { Download, ChevronLeft, ChevronRight, ArrowUpDown, Loader2 } from 'lucide-react';
import { apiGet, apiUrl, buildQueryString, formatINR, formatNumber } from '../api/client';
import { GlobalFilterState } from '../types/analytics';

interface ExplorerResponse {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  rows: Record<string, string | number | boolean>[];
}

const COLUMNS = [
  { key: 'purchase_date', label: 'Date' },
  { key: 'user_id', label: 'User ID' },
  { key: 'product_id', label: 'Product ID' },
  { key: 'category', label: 'Category' },
  { key: 'subcategory', label: 'Subcategory' },
  { key: 'brand', label: 'Brand' },
  { key: 'price', label: 'Price' },
  { key: 'discount', label: 'Disc %' },
  { key: 'final_price', label: 'Final Price' },
  { key: 'rating', label: 'Rating' },
  { key: 'seller_id', label: 'Seller' },
  { key: 'location', label: 'Location' },
  { key: 'device', label: 'Device' },
  { key: 'payment_method', label: 'Payment' },
  { key: 'delivery_status', label: 'Status' },
  { key: 'is_returned', label: 'Returned' },
];

export const ExplorerPage: React.FC<{ filters: GlobalFilterState }> = ({ filters }) => {
  const [data, setData] = useState<ExplorerResponse | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [sortBy, setSortBy] = useState('purchase_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiGet<ExplorerResponse>('/api/explorer', filters, {
      page,
      page_size: pageSize,
      sort_by: sortBy,
      sort_dir: sortDir,
    })
      .then((res) => active && setData(res))
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [filters, page, pageSize, sortBy, sortDir]);

  const toggleSort = (col: string) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
  };

  const exportUrl = apiUrl(`/api/explorer/export${buildQueryString(filters)}`);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">Interactive Dataset Explorer</h3>
          <p className="text-xs text-slate-500">
            Backend-paginated DuckDB queries across {data ? formatNumber(data.total) : '1,000,000'} matching records
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <select
            value={pageSize}
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value={15}>15 rows / page</option>
            <option value={25}>25 rows / page</option>
            <option value={50}>50 rows / page</option>
            <option value={100}>100 rows / page</option>
          </select>

          <a
            href={exportUrl}
            download
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#FF9900]" />
            Export Filtered CSV
          </a>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#FF9900]" />
            <span className="text-xs font-medium">Fetching page {page}...</span>
          </div>
        ) : error ? (
          <div className="p-8 text-center text-xs text-rose-600">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left whitespace-nowrap">
              <thead className="bg-slate-50 text-slate-600 uppercase border-b border-slate-200">
                <tr>
                  {COLUMNS.map((c) => (
                    <th
                      key={c.key}
                      onClick={() => toggleSort(c.key)}
                      className="px-3.5 py-3 cursor-pointer hover:bg-slate-100 select-none"
                    >
                      <span className="inline-flex items-center gap-1">
                        {c.label}
                        <ArrowUpDown className={`w-3 h-3 ${sortBy === c.key ? 'text-[#FF9900]' : 'text-slate-400'}`} />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    <td className="px-3.5 py-2.5">{String(row.purchase_date)}</td>
                    <td className="px-3.5 py-2.5 font-mono">{String(row.user_id)}</td>
                    <td className="px-3.5 py-2.5 font-mono">{String(row.product_id)}</td>
                    <td className="px-3.5 py-2.5">{String(row.category)}</td>
                    <td className="px-3.5 py-2.5">{String(row.subcategory)}</td>
                    <td className="px-3.5 py-2.5 font-medium">{String(row.brand)}</td>
                    <td className="px-3.5 py-2.5">{formatINR(Number(row.price))}</td>
                    <td className="px-3.5 py-2.5">{String(row.discount)}%</td>
                    <td className="px-3.5 py-2.5 font-semibold">{formatINR(Number(row.final_price))}</td>
                    <td className="px-3.5 py-2.5">{String(row.rating)} ★</td>
                    <td className="px-3.5 py-2.5 font-mono">{String(row.seller_id)}</td>
                    <td className="px-3.5 py-2.5">{String(row.location)}</td>
                    <td className="px-3.5 py-2.5">{String(row.device)}</td>
                    <td className="px-3.5 py-2.5">{String(row.payment_method)}</td>
                    <td className="px-3.5 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        row.delivery_status === 'Delivered' ? 'bg-emerald-50 text-emerald-700' :
                        row.delivery_status === 'Delayed' ? 'bg-amber-50 text-amber-700' :
                        row.delivery_status === 'Returned' ? 'bg-rose-50 text-rose-700' :
                        'bg-sky-50 text-sky-700'
                      }`}>
                        {String(row.delivery_status)}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5">{row.is_returned ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {data && (
          <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Page <strong>{data.page}</strong> of <strong>{formatNumber(data.total_pages)}</strong> ({formatNumber(data.total)} total records)
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                disabled={page >= data.total_pages}
                onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white disabled:opacity-40 hover:bg-slate-50"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
