import { useCallback, useEffect, useState } from 'react';
import type { Any } from './api';

export const LEVELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];
export const lvl = (n: Any) => n ? `${LEVELS[n] || n} (${n})` : 'Not known yet';

export function useFetch<T = Any>(fn: () => Promise<T>, deps: Any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setLoading(true); setError('');
    try { setData(await fn()); } catch (e: Any) { setError(e.message || String(e)); }
    finally { setLoading(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { data, loading, error, reload, setData };
}

export const Card = ({ title, children, action, className = '' }: Any) => (
  <section className={`bg-white rounded-2xl shadow-card border border-slate-200 p-5 ${className}`}>
    {(title || action) && <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="font-semibold text-ink text-base">{title}</h2>{action}</div>}
    {children}
  </section>
);
export const Btn = ({ children, onClick, variant = 'primary', disabled, type, className = '' }: Any) => (
  <button type={type || 'button'} disabled={disabled} onClick={onClick}
    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-brand-600 disabled:opacity-50 disabled:cursor-not-allowed ${
      variant === 'primary' ? 'bg-brand-600 text-white hover:bg-brand-700' :
      variant === 'danger' ? 'bg-red-600 text-white hover:bg-red-700' :
      variant === 'ghost' ? 'text-brand-700 hover:bg-brand-50' :
      'bg-white border border-slate-300 text-slate-800 hover:bg-slate-50'} ${className}`}>{children}</button>
);
export const Field = ({ label, children }: Any) => (
  <label className="block"><span className="block text-sm font-medium text-slate-700 mb-1">{label}</span>{children}</label>
);
export const inputCls = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600 focus:border-brand-600';
export const Input = (p: Any) => <input {...p} className={`${inputCls} ${p.className || ''}`} />;
export const Select = ({ children, ...p }: Any) => <select {...p} className={`${inputCls} ${p.className || ''}`}>{children}</select>;
export const Textarea = (p: Any) => <textarea {...p} className={`${inputCls} ${p.className || ''}`} />;

export const Badge = ({ children, tone = 'slate' }: Any) => {
  const tones: Any = { slate: 'bg-slate-100 text-slate-700', green: 'bg-green-100 text-green-800', amber: 'bg-amber-100 text-amber-900', red: 'bg-red-100 text-red-800', blue: 'bg-brand-50 text-brand-700', grey: 'bg-slate-200 text-slate-600' };
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone] || tones.slate}`}>{children}</span>;
};

export function traffic(score: Any, light?: string) {
  const l = (light || '').toLowerCase();
  if (l.includes('green') || score >= 80) return { dot: '🟢', label: 'Ready for role', tone: 'green' };
  if (l.includes('amber') || l.includes('yellow') || (score >= 55 && score != null)) return { dot: '🟡', label: 'Small gaps', tone: 'amber' };
  if (l.includes('red') || (score != null && score < 55)) return { dot: '🔴', label: 'Needs training', tone: 'red' };
  return { dot: '⚪', label: 'Not enough information yet', tone: 'grey' };
}
export const Traffic = ({ score, light }: Any) => {
  const t = traffic(score, light);
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden>{t.dot}</span>
    <Badge tone={t.tone}>{score != null ? `${Math.round(score)}% · ` : ''}{t.label}</Badge></span>;
};
export const Bar = ({ pct }: { pct: number }) => (
  <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden min-w-[70px]" role="progressbar" aria-valuenow={Math.round(pct)}>
    <div className={`h-full rounded-full ${pct >= 80 ? 'bg-green-500' : pct >= 55 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${Math.max(0, Math.min(100, pct))}%` }} /></div>
);
export const Loading = ({ text = 'Loading…' }: Any) => <div className="py-10 text-center text-slate-500 text-sm" role="status"><span className="inline-block animate-spin mr-2">◌</span>{text}</div>;
export const Empty = ({ title = 'Nothing here yet', hint }: Any) => (
  <div className="py-10 text-center"><p className="font-medium text-slate-700">{title}</p>{hint && <p className="text-sm text-slate-500 mt-1">{hint}</p>}</div>
);
export const ErrorBox = ({ error, retry }: Any) => error ? (
  <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm flex justify-between gap-3" role="alert">
    <span>⚠️ {error}</span>{retry && <button className="underline font-medium shrink-0" onClick={retry}>Try again</button>}</div>
) : null;

export const Modal = ({ title, onClose, children, wide }: Any) => (
  <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-start sm:items-center justify-center p-3 overflow-y-auto" onClick={onClose}>
    <div role="dialog" aria-label={title} className={`bg-white rounded-2xl shadow-xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} my-6`} onClick={e => e.stopPropagation()}>
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
        <h2 className="font-semibold text-ink">{title}</h2>
        <button aria-label="Close" onClick={onClose} className="text-slate-500 hover:text-slate-900 text-xl leading-none px-2">×</button></div>
      <div className="px-5 py-4 max-h-[75vh] overflow-y-auto">{children}</div>
    </div></div>
);
export const fmtDate = (d: Any) => d ? new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';
export const asList = (d: Any): Any[] => Array.isArray(d) ? d : (d?.items || d?.results || d?.data || []);

/* ---- Interconnected cards: shared navigation helpers ---- */
export type NavParams = { empId?: number; people?: string; dept?: string; role?: string;
  skill?: string; section?: string; status?: string; q?: string; category?: string; planEmpId?: number };
export type Go = (page: string, params?: NavParams | number) => void;
/** Spread onto a card element (with className including "sg-clickable") to make it a keyboard-accessible link. */
export const clickProps = (onClick: () => void, label: string) => ({
  role: 'link' as const, tabIndex: 0, 'aria-label': label, title: label,
  onClick,
  onKeyDown: (e: Any) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); } },
});
/** For inner buttons/links inside a clickable card. */
export const stop = (e: Any) => e.stopPropagation();
/** Scroll to an element id and flash-highlight it (deep-link target). */
export function scrollFlash(id?: string, delay = 350) {
  if (!id) return;
  setTimeout(() => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('sg-flash'); void (el as Any).offsetWidth; el.classList.add('sg-flash');
    setTimeout(() => el.classList.remove('sg-flash'), 2600);
  }, delay);
}
