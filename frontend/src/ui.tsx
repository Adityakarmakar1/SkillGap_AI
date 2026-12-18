import { useCallback, useEffect, useRef, useState } from 'react';
import type { Any } from './api';

export const LEVELS = ['', 'Beginner', 'Basic', 'Intermediate', 'Advanced', 'Expert'];
export const lvl = (n: Any) => n ? `${LEVELS[n] || n} (${n})` : 'Not known yet';

export function useFetch<T = Any>(fn: () => Promise<T>, deps: Any[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const fnRef = useRef(fn); fnRef.current = fn; // reload() always calls the latest closure
  const seq = useRef(0);                        // only the newest request may write state
  const dataRef = useRef<T | null>(null);
  const depsRef = useRef<Any[] | null>(null);
  const reload = useCallback(async () => {
    const mine = ++seq.current;
    /* Same-deps reload with data already on screen is a background refresh:
       keep the content up instead of flashing a spinner (polling, retries).
       A deps change (new employee, new search) is a fresh load: show loading
       and drop the previous subject's data so it is never shown as current. */
    const depsChanged = !depsRef.current || depsRef.current.length !== deps.length
      || deps.some((d, i) => !Object.is(d, depsRef.current![i]));
    depsRef.current = deps;
    if (depsChanged) { dataRef.current = null; setData(null); setLoading(true); }
    else if (dataRef.current == null) setLoading(true);
    setError('');
    try {
      const v = await fnRef.current();
      if (seq.current !== mine) return; // superseded or unmounted
      dataRef.current = v; setData(v);
    } catch (e: Any) {
      if (seq.current !== mine) return;
      setError(e?.message || String(e));
    } finally {
      if (seq.current === mine) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => () => { seq.current++; }, []); // ignore in-flight result after unmount
  return { data, loading, error, reload, setData };
}

export const Card = ({ title, children, action, className = '' }: Any) => (
  <section className={`bg-white rounded-2xl shadow-card border border-slate-200 p-5 ${className}`}>
    {(title || action) && <div className="flex items-center justify-between gap-3 mb-4">
      {title ? <h2 className="font-semibold text-ink text-base">{title}</h2> : <span />}{action}</div>}
    {children}
  </section>
);
export const Btn = ({ children, onClick, variant = 'primary', disabled, type, className = '', ...rest }: Any) => (
  <button type={type || 'button'} disabled={disabled} onClick={onClick} {...rest}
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
  const s = typeof score === 'number' && Number.isFinite(score) ? score : null;
  if (l.includes('green') || (s != null && s >= 80)) return { dot: '🟢', label: 'Ready for role', tone: 'green' };
  if (l.includes('amber') || l.includes('yellow') || (s != null && s >= 55)) return { dot: '🟡', label: 'Small gaps', tone: 'amber' };
  if (l.includes('red') || (s != null && s < 55)) return { dot: '🔴', label: 'Needs training', tone: 'red' };
  return { dot: '⚪', label: 'Not enough information yet', tone: 'grey' };
}
export const Traffic = ({ score, light }: Any) => {
  const t = traffic(score, light);
  const s = typeof score === 'number' && Number.isFinite(score) ? score : null;
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span aria-hidden>{t.dot}</span>
    <Badge tone={t.tone}>{s != null ? `${Math.round(s)}% · ` : ''}{t.label}</Badge></span>;
};
export const Bar = ({ pct }: { pct: number }) => {
  const v = Number.isFinite(pct) ? Math.max(0, Math.min(100, pct)) : 0;
  return <div className="h-2.5 rounded-full bg-slate-200 overflow-hidden min-w-[70px]" role="progressbar"
    aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} aria-label={`${Math.round(v)}%`}>
    <div className={`h-full rounded-full ${v >= 80 ? 'bg-green-500' : v >= 55 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${v}%` }} /></div>;
};
export const Loading = ({ text = 'Loading…' }: Any) => <div className="py-10 text-center text-slate-500 text-sm" role="status"><span className="inline-block animate-spin mr-2" aria-hidden>◌</span>{text}</div>;
export const Empty = ({ title = 'Nothing here yet', hint }: Any) => (
  <div className="py-10 text-center"><p className="font-medium text-slate-700">{title}</p>{hint && <p className="text-sm text-slate-500 mt-1">{hint}</p>}</div>
);
export const ErrorBox = ({ error, retry }: Any) => error ? (
  <div className="rounded-xl bg-red-50 border border-red-200 text-red-800 px-4 py-3 text-sm flex justify-between gap-3" role="alert">
    <span>⚠️ {error}</span>{retry && <button type="button" className="underline font-medium shrink-0" onClick={retry}>Try again</button>}</div>
) : null;

let modalSeq = 0;
export const Modal = ({ title, onClose, children, wide }: Any) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const [titleId] = useState(() => `sg-modal-title-${++modalSeq}`);
  useEffect(() => {
    const prevFocus = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (overlayRef.current?.querySelector<HTMLElement>('input:not([type="hidden"]), select, textarea')
      || overlayRef.current?.querySelector<HTMLElement>('[data-sg-modal-close]'))?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      /* Only the topmost modal closes on Escape. */
      const all = document.querySelectorAll('[data-sg-modal]');
      if (all[all.length - 1] === overlayRef.current) closeRef.current?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus?.();
    };
  }, []);
  return (
    <div ref={overlayRef} data-sg-modal className="fixed inset-0 z-50 bg-slate-900/50 flex items-start sm:items-center justify-center p-3 overflow-y-auto"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId}
        className={`bg-white rounded-2xl shadow-xl w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} my-6`}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <h2 id={titleId} className="font-semibold text-ink">{title}</h2>
          <button type="button" data-sg-modal-close aria-label="Close" onClick={onClose} className="text-slate-500 hover:text-slate-900 text-xl leading-none px-2">×</button></div>
        <div className="px-5 py-4 max-h-[75vh] overflow-y-auto">{children}</div>
      </div></div>
  );
};
export const fmtDate = (d: Any) => {
  if (!d) return '—';
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? '—' : t.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
};
export const asList = (d: Any): Any[] =>
  Array.isArray(d) ? d
  : Array.isArray(d?.items) ? d.items
  : Array.isArray(d?.results) ? d.results
  : Array.isArray(d?.data) ? d.data : [];

/* ---- Interconnected cards: shared navigation helpers ---- */
export type NavParams = { empId?: number; people?: string; dept?: string; role?: string;
  skill?: string; section?: string; status?: string; q?: string; category?: string; planEmpId?: number };
export type Go = (page: string, params?: NavParams | number) => void;
/** Spread onto a card element (with className including "sg-clickable") to make it a keyboard-accessible link. */
export const clickProps = (onClick: () => void, label: string) => ({
  role: 'link' as const, tabIndex: 0, 'aria-label': label, title: label,
  onClick: (e: Any) => {
    /* A nested control (button/link/input, or a nested clickable) handles its
       own click — the card must not also fire and override its destination. */
    const inner = e.target?.closest?.('button, a, input, select, textarea, [role="link"], [role="button"]');
    if (inner && inner !== e.currentTarget) return;
    e.stopPropagation();
    onClick();
  },
  onKeyDown: (e: Any) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    /* Native button/link already fires click for Enter/Space — handling it
       here too would double-fire. */
    const tag = e.currentTarget?.tagName;
    if (tag === 'BUTTON' || tag === 'A') return;
    const inner = e.target?.closest?.('button, a, input, select, textarea, [role="link"], [role="button"]');
    if (inner && inner !== e.currentTarget) return; // nested clickable handles (and stops) it
    e.preventDefault(); e.stopPropagation(); onClick();
  },
});
/** For inner buttons/links inside a clickable card. */
export const stop = (e: Any) => e.stopPropagation();
/** Scroll to an element id and flash-highlight it (deep-link target).
 *  The target may not exist yet (page still loading) — retry briefly,
 *  then give up silently. A repeat call for the same id replaces the old one. */
const flashTimers: Record<string, Any> = {};
export function scrollFlash(id?: string, delay = 350) {
  if (!id) return;
  clearTimeout(flashTimers[id]);
  let tries = 0;
  const attempt = () => {
    const el = document.getElementById(id);
    if (!el) {
      if (++tries <= 6) flashTimers[id] = setTimeout(attempt, 300);
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' });
    el.classList.remove('sg-flash'); void (el as Any).offsetWidth; el.classList.add('sg-flash');
    flashTimers[id] = setTimeout(() => el.classList.remove('sg-flash'), 2600);
  };
  flashTimers[id] = setTimeout(attempt, delay);
}
