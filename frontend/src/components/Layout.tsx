import React, { useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Package,
  Users,
  Tag,
  Store,
  Truck,
  MapPin,
  CreditCard,
  Table2,
  Sparkles,
  RotateCcw,
  Search,
  Database,
  Menu,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { GlobalFilterState, MetaInfo, PageId } from '../types/analytics';

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  filters: GlobalFilterState;
  onFilterChange: (patch: Partial<GlobalFilterState>) => void;
  onResetFilters: () => void;
  meta: MetaInfo | null;
  children: React.ReactNode;
}

const NAV_ITEMS: { id: PageId; label: string; icon: React.ReactNode; badge?: string }[] = [
  { id: 'overview', label: 'Overview Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'historical', label: 'Historical Sales', icon: <TrendingUp className="w-4 h-4" /> },
  { id: 'products', label: 'Product & Category', icon: <Package className="w-4 h-4" /> },
  { id: 'customers', label: 'Customer Behaviour', icon: <Users className="w-4 h-4" /> },
  { id: 'pricing', label: 'Pricing & Discounts', icon: <Tag className="w-4 h-4" /> },
  { id: 'sellers', label: 'Seller Performance', icon: <Store className="w-4 h-4" /> },
  { id: 'delivery', label: 'Delivery & Returns', icon: <Truck className="w-4 h-4" /> },
  { id: 'geography', label: 'Geographic Analysis', icon: <MapPin className="w-4 h-4" /> },
  { id: 'payments', label: 'Payment & Device', icon: <CreditCard className="w-4 h-4" /> },
  { id: 'explorer', label: 'Data Explorer', icon: <Table2 className="w-4 h-4" /> },
  { id: 'cleaning', label: 'Data Cleaning Studio', icon: <Sparkles className="w-4 h-4" />, badge: 'Lab' },
];

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  filters,
  onFilterChange,
  onResetFilters,
  meta,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  const activeFilterCount = Object.values(filters).filter((v) => v && v.trim() !== '').length;

  return (
    <div className="min-h-screen flex bg-[#F5F7FA] text-[#0F172A]">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Navy Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-68 bg-[#0F172A] text-slate-200 flex flex-col shrink-0 transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="px-5 py-5 border-b border-slate-800/90 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#FF9900] text-[#0F172A] flex items-center justify-center font-extrabold text-lg shadow-sm">
              A
            </div>
            <div>
              <h1 className="text-sm font-bold text-white leading-tight">Amazon Analytics</h1>
              <p className="text-[11px] text-slate-400">1M Records EDA Suite</p>
            </div>
          </div>
          <button
            className="lg:hidden text-slate-400 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Analytics Modules
          </div>
          {NAV_ITEMS.slice(0, 10).map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#FF9900] text-[#0F172A] font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
              </button>
            );
          })}

          <div className="pt-4 px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Data Engineering
          </div>
          {NAV_ITEMS.slice(10).map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
                  active
                    ? 'bg-[#FF9900] text-[#0F172A] font-semibold shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white border border-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                      active ? 'bg-[#0F172A] text-[#FF9900]' : 'bg-amber-500/20 text-amber-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Dataset Footer */}
        <div className="p-4 border-t border-slate-800/90 bg-slate-900/60">
          <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
            <Database className="w-3.5 h-3.5 text-[#FF9900]" />
            <span className="truncate">{meta?.dataset_name || 'amazon_ecommerce_1M.csv'}</span>
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {meta ? `${meta.total_rows.toLocaleString('en-IN')} rows × ${meta.total_columns} cols` : 'Loading schema...'}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 lg:px-7 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu className="w-5 h-5" />
              </button>
              <div>
                <h2 className="text-base lg:text-lg font-bold text-[#0F172A] leading-tight">
                  {NAV_ITEMS.find((n) => n.id === activePage)?.label}
                </h2>
                <p className="text-xs text-slate-500">
                  Amazon E-Commerce Exploratory Data Analysis &amp; Visualization
                  {meta ? ` • ${meta.min_date} to ${meta.max_date}` : ''}
                </p>
              </div>
            </div>

            {/* Global Controls */}
            {activePage !== 'cleaning' && (
              <div className="flex flex-wrap items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filters.search}
                    onChange={(e) => onFilterChange({ search: e.target.value })}
                    placeholder="Search ID, brand, city..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF9900]/40 focus:border-[#FF9900] w-44"
                  />
                </div>

                {/* Date range */}
                <input
                  type="date"
                  value={filters.start_date}
                  min={meta?.min_date}
                  max={meta?.max_date}
                  onChange={(e) => onFilterChange({ start_date: e.target.value })}
                  title="Start Purchase Date"
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF9900]/40"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={filters.end_date}
                  min={meta?.min_date}
                  max={meta?.max_date}
                  onChange={(e) => onFilterChange({ end_date: e.target.value })}
                  title="End Purchase Date"
                  className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#FF9900]/40"
                />

                <button
                  onClick={() => setShowMoreFilters((s) => !s)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                    showMoreFilters || activeFilterCount > 0
                      ? 'bg-amber-50 border-amber-300 text-amber-800'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filters
                  {activeFilterCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#FF9900] text-[#0F172A] text-[10px] font-bold">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                <button
                  onClick={onResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                  title="Reset all filters"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              </div>
            )}
          </div>

          {/* Expandable Global Filter Bar */}
          {showMoreFilters && activePage !== 'cleaning' && meta && (
            <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              <select
                value={filters.category}
                onChange={(e) => onFilterChange({ category: e.target.value })}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Categories</option>
                {meta.filters.categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              <select
                value={filters.brand}
                onChange={(e) => onFilterChange({ brand: e.target.value })}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Brands</option>
                {meta.filters.brands.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>

              <select
                value={filters.location}
                onChange={(e) => onFilterChange({ location: e.target.value })}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Locations</option>
                {meta.filters.locations.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>

              <select
                value={filters.payment_method}
                onChange={(e) => onFilterChange({ payment_method: e.target.value })}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Payment Methods</option>
                {meta.filters.payment_methods.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>

              <select
                value={filters.delivery_status}
                onChange={(e) => onFilterChange({ delivery_status: e.target.value })}
                className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="">All Delivery Statuses</option>
                {meta.filters.delivery_statuses.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
          )}
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 lg:p-7 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
};
