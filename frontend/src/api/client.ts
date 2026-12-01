import { GlobalFilterState } from '../types/analytics';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

export function buildQueryString(filters: Partial<GlobalFilterState>, extra?: Record<string, string | number>): string {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      params.set(k, String(v).trim());
    }
  });
  if (extra) {
    Object.entries(extra).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        params.set(k, String(v));
      }
    });
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export async function apiGet<T>(path: string, filters?: Partial<GlobalFilterState>, extra?: Record<string, string | number>): Promise<T> {
  const url = apiUrl(`${path}${buildQueryString(filters || {}, extra)}`);
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${res.status}: ${text || res.statusText}`);
  }
  return res.json();
}

export async function apiPost<T>(path: string, body: unknown, extraHeaders?: Record<string, string>): Promise<T> {
  const res = await fetch(apiUrl(path), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(extraHeaders || {}) },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    let message = `API ${res.status}: ${text || res.statusText}`;
    try {
      const parsed = JSON.parse(text);
      if (parsed?.detail) {
        message = String(parsed.detail);
      }
    } catch {
      // keep fallback message when body is not JSON
    }
    throw new Error(message);
  }
  return res.json();
}

export function formatINR(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '₹0';
  if (Math.abs(val) >= 1e7) return `₹${(val / 1e7).toFixed(2)} Cr`;
  if (Math.abs(val) >= 1e5) return `₹${(val / 1e5).toFixed(2)} L`;
  return `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

export function formatNumber(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(val)) return '0';
  return val.toLocaleString('en-IN');
}
