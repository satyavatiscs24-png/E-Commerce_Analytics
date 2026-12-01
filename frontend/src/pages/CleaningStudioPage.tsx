import React, { useEffect, useState } from 'react';
import {
  RotateCcw, Download, CheckCircle2, AlertTriangle, Sparkles, ArrowRight, Play, Loader2, Lock, LogIn, LogOut, ShieldCheck
} from 'lucide-react';
import type { Session } from '@supabase/supabase-js';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from 'recharts';
import { apiGet, apiPost, apiUrl, formatNumber } from '../api/client';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type StudioStep =
  | 'raw'
  | 'missing'
  | 'duplicates'
  | 'types'
  | 'invalid'
  | 'outliers'
  | 'transform'
  | 'compare'
  | 'report';

const PIPELINE_STEPS: { id: StudioStep; label: string; logKey?: string }[] = [
  { id: 'raw', label: '1. Raw Inspection' },
  { id: 'missing', label: '2. Missing Values', logKey: 'missing_values' },
  { id: 'duplicates', label: '3. Duplicates', logKey: 'duplicate_removal' },
  { id: 'types', label: '4. Type Conversion' },
  { id: 'invalid', label: '5. Invalid Values', logKey: 'invalid_values' },
  { id: 'outliers', label: '6. IQR Outliers', logKey: 'outlier_analysis' },
  { id: 'transform', label: '7. Transformations', logKey: 'feature_engineering' },
  { id: 'compare', label: '8. Before & After' },
  { id: 'report', label: '9. Summary Report' },
];

export const CleaningStudioPage: React.FC = () => {
  const [activeStep, setActiveStep] = useState<StudioStep>('raw');
  const [sampleSize, setSampleSize] = useState<number>(10);
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [busy, setBusy] = useState(false);

  // Step-specific state
  const [missCol, setMissCol] = useState('brand');
  const [missStrategy, setMissStrategy] = useState('keep');

  const [dupCriteria, setDupCriteria] = useState('exact_row');
  const [dupData, setDupData] = useState<any>(null);

  const [typesData, setTypesData] = useState<any>(null);

  const [priceTol, setPriceTol] = useState(1.0);
  const [invalidData, setInvalidData] = useState<any>(null);

  const [outlierCol, setOutlierCol] = useState('final_price');
  const [outlierData, setOutlierData] = useState<any>(null);

  const [transformData, setTransformData] = useState<any>(null);

  const refreshOverview = async (sz = sampleSize) => {
    setLoading(true);
    try {
      const res = await apiGet<any>('/api/cleaning/overview', undefined, { sample_size: sz });
      setOverview(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshOverview(sampleSize);
  }, [sampleSize]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabase) return;
    setAuthBusy(true);
    setErrMsg(null);
    setActionMsg(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      if (error) {
        setErrMsg(error.message);
      } else {
        setLoginPassword('');
        setActionMsg('Signed in via Supabase Auth. Backend will verify admin authorization on write operations.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    setAuthBusy(true);
    setErrMsg(null);
    try {
      await supabase.auth.signOut();
      setActionMsg('Signed out.');
    } finally {
      setAuthBusy(false);
    }
  };

  useEffect(() => {
    if (activeStep === 'duplicates') {
      apiGet<any>('/api/cleaning/duplicates', undefined, { criteria: dupCriteria }).then(setDupData);
    } else if (activeStep === 'types') {
      apiGet<any>('/api/cleaning/types').then(setTypesData);
    } else if (activeStep === 'invalid') {
      apiGet<any>('/api/cleaning/invalid', undefined, { price_tolerance: priceTol }).then(setInvalidData);
    } else if (activeStep === 'outliers') {
      apiGet<any>('/api/cleaning/outliers', undefined, { column: outlierCol }).then(setOutlierData);
    } else if (activeStep === 'transform') {
      apiGet<any>('/api/cleaning/transformations').then(setTransformData);
    }
  }, [activeStep, dupCriteria, priceTol, outlierCol]);

  const postStudio = (path: string, body: unknown) => {
    const token = session?.access_token;
    return apiPost<any>(
      path,
      body,
      token ? { Authorization: `Bearer ${token}` } : undefined
    );
  };

  const runAction = async (fn: () => Promise<any>) => {
    setBusy(true);
    setActionMsg(null);
    setErrMsg(null);
    try {
      const res = await fn();
      setActionMsg(res.details || res.explanation || res.message || 'Operation applied.');
      await refreshOverview(sampleSize);
    } catch (e: any) {
      setErrMsg(e?.message || 'Operation failed.');
    } finally {
      setBusy(false);
    }
  };

  const isReadonly = Boolean(overview?.security?.readonly);
  const applied = new Set<string>(overview?.applied_steps || []);

  return (
    <div className="space-y-6">
      {/* Header Banner & Color Legend */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FF9900]" />
            <h2 className="text-lg font-bold text-[#0F172A]">Data Cleaning &amp; Transformation Studio</h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Interactive workbench operating on a separate DuckDB working copy of <code className="bg-slate-100 px-1.5 py-0.5 rounded">amazon_ecommerce_1M.csv</code>. Original raw data is never modified.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-[11px] font-medium bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Missing / Duplicate</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Suspicious / Outlier</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Cleaned / Retained</span>
          </div>

          {isReadonly && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" /> Read-Only Demo Mode
            </span>
          )}

          {!isReadonly && isSupabaseConfigured && session && (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="font-medium truncate max-w-[180px]">{session.user.email}</span>
              <button
                type="button"
                disabled={authBusy}
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 font-semibold text-emerald-900 hover:underline ml-1"
              >
                <LogOut className="w-3 h-3" /> Sign Out
              </button>
            </div>
          )}

          <button
            disabled={busy || isReadonly}
            onClick={() => runAction(() => postStudio('/api/cleaning/reset', {}))}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 disabled:opacity-45"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Working Copy
          </button>
        </div>
      </div>

      {/* Admin Sign-In Bar (when STUDIO_READONLY=false and signed out) */}
      {!isReadonly && !session && (
        <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <p className="font-semibold text-[#FF9900]">Admin Authentication Required for Cleaning Studio Writes</p>
            <p className="text-slate-300 mt-0.5">
              {isSupabaseConfigured
                ? 'Sign in with an authorized administrator account. FastAPI verifies your Supabase JWT on every write request.'
                : 'Supabase client environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) are not configured.'}
            </p>
          </div>
          {isSupabaseConfigured && (
            <form onSubmit={handleSignIn} className="flex flex-wrap items-center gap-2">
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Admin email"
                className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF9900]/50"
              />
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Password"
                className="px-3 py-1.5 text-xs bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#FF9900]/50"
              />
              <button
                type="submit"
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#FF9900] text-[#0F172A] hover:bg-amber-400 disabled:opacity-50"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Step-by-Step Pipeline Navigator */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-xs overflow-x-auto">
        <div className="flex items-center gap-1.5 min-w-max">
          {PIPELINE_STEPS.map((s, idx) => {
            const active = activeStep === s.id;
            const done = s.logKey ? applied.has(s.logKey) : false;
            return (
              <React.Fragment key={s.id}>
                <button
                  onClick={() => setActiveStep(s.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#0F172A] text-white shadow-sm'
                      : done
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                  {s.label}
                </button>
                {idx < PIPELINE_STEPS.length - 1 && <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {actionMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between">
          <span>{actionMsg}</span>
          <button onClick={() => setActionMsg(null)} className="text-emerald-600 font-bold">✕</button>
        </div>
      )}

      {errMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between">
          <span>{errMsg}</span>
          <button onClick={() => setErrMsg(null)} className="text-rose-600 font-bold">✕</button>
        </div>
      )}

      {loading && !overview ? (
        <div className="bg-white rounded-2xl p-16 flex items-center justify-center gap-2 text-slate-500 text-xs">
          <Loader2 className="w-5 h-5 animate-spin text-[#FF9900]" />
          Loading raw &amp; working dataset profiles...
        </div>
      ) : (
        <>
          {/* STEP 1: RAW DATA PREVIEW */}
          {activeStep === 'raw' && overview && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">Original Rows</p>
                  <p className="text-xl font-bold mt-1">{formatNumber(overview.raw.rows)}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">Columns</p>
                  <p className="text-xl font-bold mt-1">{overview.raw.columns}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">Missing Values</p>
                  <p className="text-xl font-bold mt-1 text-emerald-600">{formatNumber(overview.raw.missing_values)}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">Exact Duplicates</p>
                  <p className="text-xl font-bold mt-1 text-emerald-600">{formatNumber(overview.raw.exact_duplicates)}</p>
                </div>
                <div className="bg-white p-4 rounded-2xl border border-slate-200/80">
                  <p className="text-[11px] text-slate-500 uppercase font-semibold">Price Rounding Diff &gt;₹1</p>
                  <p className="text-xl font-bold mt-1 text-amber-600">{formatNumber(overview.raw.price_variance_gt_1)}</p>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-base font-semibold">Original Raw Dataset Sample</h3>
                    <p className="text-xs text-slate-500">Actual records from amazon_ecommerce_1M.csv before any cleaning</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">Sample size:</span>
                    {[10, 15, 20].map((sz) => (
                      <button
                        key={sz}
                        onClick={() => setSampleSize(sz)}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          sampleSize === sz ? 'bg-[#FF9900] text-[#0F172A]' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left whitespace-nowrap">
                    <thead className="bg-slate-50 text-slate-600 uppercase">
                      <tr>
                        <th className="px-3 py-2">#</th>
                        {overview.raw.schema.map((c: any) => (
                          <th key={c.name} className="px-3 py-2">
                            <div>{c.name}</div>
                            <div className="text-[9px] font-normal text-slate-400">{c.type}</div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {overview.raw.sample.map((row: any) => (
                        <tr key={row.row_id} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-mono text-slate-400">{row.row_id}</td>
                          {overview.raw.schema.map((c: any) => (
                            <td key={c.name} className="px-3 py-2">{String(row[c.name])}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: MISSING VALUES */}
          {activeStep === 'missing' && overview && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
                <h3 className="text-base font-semibold">Missing Value Detection &amp; Column Strategy</h3>
                <p className="text-xs text-slate-600">
                  Full-dataset scan across 1,000,000 records confirms <strong>{overview.working.missing_values}</strong> missing values in the working dataset. You can still test column-specific imputation or row-removal strategies and log the validation step.
                </p>

                <div className="flex flex-wrap items-center gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <select value={missCol} onChange={(e) => setMissCol(e.target.value)} className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg">
                    {overview.raw.schema.map((c: any) => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                  <select value={missStrategy} onChange={(e) => setMissStrategy(e.target.value)} className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg">
                    <option value="keep">Keep missing values unchanged</option>
                    <option value="drop_rows">Remove rows with missing values</option>
                    <option value="fill_mean">Fill numerical using Mean</option>
                    <option value="fill_median">Fill numerical using Median</option>
                    <option value="fill_mode">Fill categorical using Mode</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => runAction(() => postStudio('/api/cleaning/missing', { column: missCol, strategy: missStrategy }))}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF9900] text-[#0F172A] hover:bg-amber-400"
                  >
                    <Play className="w-3.5 h-3.5" /> Apply Operation
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                  {Object.entries(overview.working.missing_by_col).map(([col, cnt]: [string, any]) => (
                    <div key={col} className={`p-3 rounded-xl border text-xs ${cnt > 0 ? 'bg-rose-50 border-rose-200' : 'bg-emerald-50/40 border-emerald-200/70'}`}>
                      <div className="font-semibold text-[#0F172A]">{col}</div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Missing: <strong>{cnt}</strong> ({((cnt / Math.max(1, overview.working.rows)) * 100).toFixed(2)}%)
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: DUPLICATE DETECTION */}
          {activeStep === 'duplicates' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">Duplicate Detection &amp; Removal</h3>
                  <p className="text-xs text-slate-500">
                    Exact complete-row duplicates differ from repeated user/product orders. Choose criteria to inspect:
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={dupCriteria} onChange={(e) => setDupCriteria(e.target.value)} className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg">
                    <option value="exact_row">Exact Complete Row (All 20 Columns)</option>
                    <option value="user_product_date">Same (user_id, product_id, purchase_date)</option>
                    <option value="user_product">Same (user_id, product_id)</option>
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => runAction(() => postStudio('/api/cleaning/duplicates/remove', { criteria: dupCriteria }))}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700"
                  >
                    Remove Duplicates
                  </button>
                </div>
              </div>

              {dupData && (
                <>
                  <div className="grid grid-cols-3 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500">Duplicate Rows ({dupCriteria}):</span>
                      <div className="text-lg font-bold text-rose-600 mt-0.5">{formatNumber(dupData.duplicate_rows)} ({dupData.duplicate_pct}%)</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500">Unique Records:</span>
                      <div className="text-lg font-bold text-emerald-600 mt-0.5">{formatNumber(dupData.unique_records)}</div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-500">Criteria Rule:</span>
                      <div className="text-xs font-medium text-slate-700 mt-1">{dupData.description}</div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Row ID</th>
                          <th className="px-3 py-2">User ID</th>
                          <th className="px-3 py-2">Product ID</th>
                          <th className="px-3 py-2">Category</th>
                          <th className="px-3 py-2">Brand</th>
                          <th className="px-3 py-2">Final Price</th>
                          <th className="px-3 py-2">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dupData.sample.map((r: any) => (
                          <tr key={r.row_id} className={r.is_duplicate ? 'bg-rose-50/90 text-rose-900' : 'bg-emerald-50/50 text-emerald-950'}>
                            <td className="px-3 py-2 font-bold">{r.is_duplicate ? 'DUPLICATE' : 'RETAINED'}</td>
                            <td className="px-3 py-2 font-mono">{r.row_id}</td>
                            <td className="px-3 py-2 font-mono">{r.user_id}</td>
                            <td className="px-3 py-2 font-mono">{r.product_id}</td>
                            <td className="px-3 py-2">{r.category}</td>
                            <td className="px-3 py-2">{r.brand}</td>
                            <td className="px-3 py-2">₹{r.final_price}</td>
                            <td className="px-3 py-2">{r.purchase_date}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STEP 4: DATA TYPE CONVERSION */}
          {activeStep === 'types' && typesData && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <h3 className="text-base font-semibold">Data Type Conversion (Raw Text → Analytical Types)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Column</th>
                      <th className="px-3 py-2.5">Before (Raw CSV)</th>
                      <th className="px-3 py-2.5">After (DuckDB)</th>
                      <th className="px-3 py-2.5">Sample Value</th>
                      <th className="px-3 py-2.5">Unconvertible</th>
                      <th className="px-3 py-2.5">Analytical Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {typesData.conversions.map((c: any) => (
                      <tr key={c.column} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono font-semibold">{c.column}</td>
                        <td className="px-3 py-2.5 text-slate-500">{c.raw_type}</td>
                        <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">{c.target_type}</span></td>
                        <td className="px-3 py-2.5 font-mono">{String(c.sample_after)}</td>
                        <td className="px-3 py-2.5">{c.unconvertible}</td>
                        <td className="px-3 py-2.5 text-slate-600">{c.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 5: INVALID VALUE DETECTION */}
          {activeStep === 'invalid' && invalidData && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold">Invalid &amp; Inconsistent Value Detection</h3>
                    <p className="text-xs text-slate-500">Validates domain bounds and price-discount formula consistency across 1M rows.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-600">Tolerance ₹:</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.1"
                      max="10"
                      value={priceTol}
                      onChange={(e) => setPriceTol(Number(e.target.value) || 1)}
                      className="w-20 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg"
                    />
                    <button
                      disabled={busy}
                      onClick={() => runAction(() => postStudio('/api/cleaning/invalid/handle', { action: 'recalculate_final_price', tolerance: priceTol }))}
                      className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#FF9900] text-[#0F172A] hover:bg-amber-400"
                    >
                      Standardize final_price
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {invalidData.checks.map((chk: any) => (
                    <div key={chk.rule} className={`p-3 rounded-xl border text-xs ${chk.count > 0 ? 'bg-amber-50 border-amber-200' : 'bg-emerald-50/40 border-emerald-200/70'}`}>
                      <div className="flex items-center justify-between font-semibold">
                        <span>{chk.rule}</span>
                        <span className={chk.count > 0 ? 'text-amber-700' : 'text-emerald-700'}>{formatNumber(chk.count)}</span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">{chk.note}</p>
                    </div>
                  ))}
                </div>

                {invalidData.suspicious_sample.length > 0 && (
                  <div className="overflow-x-auto">
                    <h4 className="text-xs font-semibold text-amber-800 mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" /> Sample Rows Exceeding ₹{priceTol} Rounding Variance (Highlighted Orange)
                    </h4>
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 uppercase">
                        <tr>
                          <th className="px-3 py-2">Row ID</th>
                          <th className="px-3 py-2">Product</th>
                          <th className="px-3 py-2">Price</th>
                          <th className="px-3 py-2">Discount %</th>
                          <th className="px-3 py-2">Actual final_price</th>
                          <th className="px-3 py-2">Expected</th>
                          <th className="px-3 py-2">Variance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-amber-100">
                        {invalidData.suspicious_sample.map((r: any) => (
                          <tr key={r.row_id} className="bg-amber-50/70">
                            <td className="px-3 py-2 font-mono">{r.row_id}</td>
                            <td className="px-3 py-2 font-mono">{r.product_id}</td>
                            <td className="px-3 py-2">₹{r.price}</td>
                            <td className="px-3 py-2">{r.discount}%</td>
                            <td className="px-3 py-2 font-semibold">₹{r.final_price}</td>
                            <td className="px-3 py-2">₹{r.expected_final_price}</td>
                            <td className="px-3 py-2 font-bold text-amber-700">₹{r.variance}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 6: OUTLIER DETECTION (IQR) */}
          {activeStep === 'outliers' && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">IQR Outlier Analysis</h3>
                  <p className="text-xs text-slate-500">Interquartile Range (Q1 − 1.5×IQR to Q3 + 1.5×IQR) calculated across the full working dataset.</p>
                </div>
                <div className="flex items-center gap-2">
                  <select value={outlierCol} onChange={(e) => setOutlierCol(e.target.value)} className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg">
                    {['final_price', 'price', 'rating', 'review_count', 'discount', 'stock', 'seller_rating', 'shipping_time_days'].map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  <button
                    disabled={busy}
                    onClick={() => runAction(() => postStudio('/api/cleaning/outliers/handle', { column: outlierCol, action: 'keep' }))}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 hover:bg-slate-50"
                  >
                    Keep Outliers
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => runAction(() => postStudio('/api/cleaning/outliers/handle', { column: outlierCol, action: 'exclude' }))}
                    className="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-500 text-[#0F172A] hover:bg-amber-400"
                  >
                    Exclude Outliers
                  </button>
                </div>
              </div>

              {outlierData && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500">Q1 (25%)</span><div className="font-bold text-sm mt-0.5">{outlierData.stats.q1}</div></div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500">Q3 (75%)</span><div className="font-bold text-sm mt-0.5">{outlierData.stats.q3}</div></div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500">IQR</span><div className="font-bold text-sm mt-0.5">{outlierData.stats.iqr}</div></div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500">Lower Bound</span><div className="font-bold text-sm mt-0.5">{outlierData.stats.lower_bound}</div></div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200"><span className="text-slate-500">Upper Bound</span><div className="font-bold text-sm mt-0.5">{outlierData.stats.upper_bound}</div></div>
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200"><span className="text-amber-700">Outliers Found</span><div className="font-bold text-sm text-amber-800 mt-0.5">{formatNumber(outlierData.outlier_count)}</div></div>
                  </div>

                  {/* Distribution Before vs After */}
                  <div className="h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={outlierData.histogram}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="bin_start" tick={{ fontSize: 11 }} />
                        <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: number) => formatNumber(v)} />
                        <Legend />
                        <Bar dataKey="count_before" name="Original Distribution" fill="#0F172A" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="count_after" name="After Excluding IQR Outliers" fill="#FF9900" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>
          )}

          {/* STEP 7: DATA TRANSFORMATION */}
          {activeStep === 'transform' && transformData && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">Feature Engineering, Encoding &amp; Min-Max Normalization</h3>
                  <p className="text-xs text-slate-500">
                    Price Min-Max range: ₹{transformData.price_min} to ₹{transformData.price_max}
                  </p>
                </div>
                <button
                  disabled={busy}
                  onClick={() => runAction(() => postStudio('/api/cleaning/transformations/apply', {}))}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#FF9900] text-[#0F172A] hover:bg-amber-400"
                >
                  Apply All Transformations to Working Copy
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[11px] text-left whitespace-nowrap">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">purchase_date (Orig)</th>
                      <th className="px-3 py-2 bg-emerald-50 text-emerald-800">year / month / qtr / day</th>
                      <th className="px-3 py-2">price → final_price</th>
                      <th className="px-3 py-2 bg-emerald-50 text-emerald-800">discount_amount</th>
                      <th className="px-3 py-2 bg-emerald-50 text-emerald-800">shipping_tier</th>
                      <th className="px-3 py-2 bg-emerald-50 text-emerald-800">device → encoded</th>
                      <th className="px-3 py-2 bg-emerald-50 text-emerald-800">price_minmax_scaled</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transformData.sample.map((r: any) => (
                      <tr key={r.row_id}>
                        <td className="px-3 py-2 font-mono">{r.purchase_date}</td>
                        <td className="px-3 py-2 bg-emerald-50/40 font-medium">{r.purchase_year} / M{r.purchase_month} / {r.purchase_quarter} / {r.purchase_day}</td>
                        <td className="px-3 py-2">₹{r.price} → ₹{r.final_price}</td>
                        <td className="px-3 py-2 bg-emerald-50/40 font-semibold">₹{r.discount_amount}</td>
                        <td className="px-3 py-2 bg-emerald-50/40">{r.shipping_tier} ({r.shipping_time_days}d)</td>
                        <td className="px-3 py-2 bg-emerald-50/40">{r.device} → {r.device_encoded}</td>
                        <td className="px-3 py-2 bg-emerald-50/40 font-mono">{r.price_minmax_scaled}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 8: BEFORE AND AFTER COMPARISON */}
          {activeStep === 'compare' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border-2 border-rose-200 p-5 space-y-3">
                <h3 className="text-base font-bold text-rose-700">BEFORE CLEANING (Raw Dataset)</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-rose-50/60 rounded-lg">Rows: <strong>{formatNumber(overview.raw.rows)}</strong></div>
                  <div className="p-2.5 bg-rose-50/60 rounded-lg">Columns: <strong>{overview.raw.columns}</strong></div>
                  <div className="p-2.5 bg-rose-50/60 rounded-lg">Missing: <strong>{overview.raw.missing_values}</strong></div>
                  <div className="p-2.5 bg-amber-50 rounded-lg">Price Diff &gt;₹1: <strong>{formatNumber(overview.raw.price_variance_gt_1)}</strong></div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left whitespace-nowrap">
                    <thead className="bg-slate-50"><tr><th className="p-2">ID</th><th className="p-2">Category</th><th className="p-2">Price</th><th className="p-2">Final</th></tr></thead>
                    <tbody>
                      {overview.raw.sample.slice(0, 8).map((r: any) => (
                        <tr key={r.row_id} className="border-t border-slate-100">
                          <td className="p-2 font-mono">{r.product_id}</td>
                          <td className="p-2">{r.category}</td>
                          <td className="p-2">₹{r.price}</td>
                          <td className="p-2">₹{r.final_price}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white rounded-2xl border-2 border-emerald-200 p-5 space-y-3">
                <h3 className="text-base font-bold text-emerald-700">AFTER CLEANING (Working Dataset)</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 bg-emerald-50/60 rounded-lg">Rows: <strong>{formatNumber(overview.working.rows)}</strong></div>
                  <div className="p-2.5 bg-emerald-50/60 rounded-lg">Columns: <strong>{overview.working.columns}</strong></div>
                  <div className="p-2.5 bg-emerald-50/60 rounded-lg">Missing: <strong>{overview.working.missing_values}</strong></div>
                  <div className="p-2.5 bg-emerald-50/60 rounded-lg">Price Diff &gt;₹1: <strong>{formatNumber(overview.working.price_variance_gt_1)}</strong></div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-[11px] text-left whitespace-nowrap">
                    <thead className="bg-slate-50"><tr><th className="p-2">ID</th><th className="p-2">Category</th><th className="p-2">Price</th><th className="p-2">Final</th></tr></thead>
                    <tbody>
                      {overview.working.sample.slice(0, 8).map((r: any) => (
                        <tr key={r.row_id} className="border-t border-slate-100 bg-emerald-50/20">
                          <td className="p-2 font-mono">{r.product_id}</td>
                          <td className="p-2">{r.category}</td>
                          <td className="p-2">₹{r.price}</td>
                          <td className="p-2 font-semibold text-emerald-700">₹{r.final_price}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* STEP 9: SUMMARY REPORT & EXPORTS */}
          {activeStep === 'report' && overview && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold">Cleaning Summary Report &amp; Audit Log</h3>
                  <p className="text-xs text-slate-500">Complete audit trail of operations applied to the working copy.</p>
                </div>
                <div className="flex items-center gap-2">
                  <a href={apiUrl('/api/cleaning/export/csv')} download className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl bg-[#0F172A] text-white hover:bg-slate-800">
                    <Download className="w-3.5 h-3.5 text-[#FF9900]" /> Download Cleaned CSV
                  </a>
                  <a href={apiUrl('/api/cleaning/export/log')} download className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-200 hover:bg-slate-50">
                    <Download className="w-3.5 h-3.5" /> Download Operation Log
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">Original → Final Rows<div className="text-base font-bold mt-1">{formatNumber(overview.raw.rows)} → {formatNumber(overview.working.rows)}</div></div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">Original → Final Cols<div className="text-base font-bold mt-1">{overview.raw.columns} → {overview.working.columns}</div></div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">Operations Logged<div className="text-base font-bold mt-1">{overview.log.length}</div></div>
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">Data Quality Status<div className="text-base font-bold text-emerald-700 mt-1">Analysis Ready</div></div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2">#</th>
                      <th className="px-3 py-2">Timestamp</th>
                      <th className="px-3 py-2">Step</th>
                      <th className="px-3 py-2">Operation</th>
                      <th className="px-3 py-2">Rows Affected</th>
                      <th className="px-3 py-2">Actor</th>
                      <th className="px-3 py-2">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.log.length === 0 ? (
                      <tr><td colSpan={7} className="px-3 py-6 text-center text-slate-400">No operations logged yet. Use steps 2–7 above to apply cleaning or transformation steps.</td></tr>
                    ) : overview.log.map((item: any) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-mono">{item.id}</td>
                        <td className="px-3 py-2 text-slate-500">{item.timestamp}</td>
                        <td className="px-3 py-2 font-semibold">{item.step}</td>
                        <td className="px-3 py-2">{item.operation}</td>
                        <td className="px-3 py-2 font-semibold">{formatNumber(item.rows_affected)}</td>
                        <td className="px-3 py-2 font-mono text-slate-600">{item.actor_email || 'system'}</td>
                        <td className="px-3 py-2 text-slate-600">{item.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
