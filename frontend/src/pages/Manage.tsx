import { useEffect, useState } from 'react';
import { get, post, put, patch, del, toast, errToast, type Any } from '../api';
import { Btn, Input, Select, Field, Modal, Loading, ErrorBox, Badge, useFetch, asList, LEVELS, Textarea, clickProps, stop, scrollFlash } from '../ui';
import { PlanList } from './People';
import './manage.css';

/* ---------- shared bits (classes prefixed per page: trn-/asm-/lib-/rol-) ---------- */
const ic = (d: Any, s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  people: ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>, 26),
  person: ic(<><circle cx="12" cy="8" r="3.6" /><path d="M5 20c1-3.4 3.7-5 7-5s6 1.6 7 5" /></>, 19),
  book: ic(<><path d="M12 6c-2-1.6-4.8-2-8-2v14c3.2 0 6 .4 8 2 2-1.6 4.8-2 8-2V4c-3.2 0-6 .4-8 2Z" /><path d="M12 6v14" /></>, 27),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" /></>, 26),
  check: ic(<><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></>, 26),
  flag: ic(<><path d="M5 21V4" /><path d="M5 4h13l-2.5 4L18 12H5" fill="currentColor" stroke="none" /></>, 25),
  grid: ic(<><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>, 26),
  trend: ic(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>, 26),
  brief: ic(<><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M9 7.5V6a3 3 0 0 1 6 0v1.5M3 13h18" /></>, 25),
  search: ic(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></>, 19),
  plus: ic(<path d="M12 5v14M5 12h14" />, 17),
  arrow: ic(<path d="M4 12h15M14 6l6 6-6 6" />, 17),
  kebab: ic(<><circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none" /></>, 20),
  chev: ic(<path d="m6 14 6-6 6 6" />, 20),
  code: ic(<path d="m8 7-5 5 5 5M16 7l5 5-5 5" />, 26),
  monitor: ic(<><rect x="3" y="4" width="18" height="13" rx="2" /><path d="M9 21h6M12 17v4" /></>, 25),
  server: ic(<><rect x="4" y="4" width="16" height="7" rx="2" /><rect x="4" y="13" width="16" height="7" rx="2" /><circle cx="8" cy="7.5" r="1.1" fill="currentColor" stroke="none" /><circle cx="8" cy="16.5" r="1.1" fill="currentColor" stroke="none" /></>, 25),
  db: ic(<><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" /></>, 26),
  cpu: ic(<><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 7V4M14 7V4M10 20v-3M14 20v-3M7 10H4M7 14H4M20 10h-3M20 14h-3" /></>, 26),
  chart: ic(<path d="M5 20v-6M11 20V5M17 20v-9M3 20h18" />, 26),
  clip: ic(<><rect x="6" y="4.5" width="12" height="16.5" rx="2" /><path d="M9.5 4.5a2.5 2.5 0 0 1 5 0M9.5 11l2 2 3.5-4" /></>, 25),
  play: ic(<><circle cx="12" cy="12" r="9" /><path d="m10 8.5 6 3.5-6 3.5Z" fill="currentColor" stroke="none" /></>, 20),
  award: ic(<><circle cx="12" cy="9" r="6" /><path d="m8.5 14-2 7 5.5-3 5.5 3-2-7" /></>, 20),
  box: ic(<><path d="M12 3 4 7v10l8 4 8-4V7Z" /><path d="m4 7 8 4 8-4M12 11v10" /></>, 20),
  tag: ic(<><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z" /><circle cx="8" cy="8" r="1.6" /></>, 19),
  list: ic(<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />, 18),
};
/* clickProps, but keyboard activation only when the card itself is focused
   (Enter/Space on inner buttons/selects must not also trigger the card). */
const cp = (fn: () => void, label: string) => { const p = clickProps(fn, label);
  return { ...p, onKeyDown: (e: Any) => { if (e.target === e.currentTarget) p.onKeyDown(e); } }; };
const slug = (v: Any) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const initials = (n: string) => (n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
function useEscape(close: () => void, active = true) {
  useEffect(() => { if (!active) return;
    const h = (e: Any) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h);
  }, [close, active]);
}

function useCountUp(target: number, ms = 1100) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
function Stat({ p, tint, icon, value, suffix = '', label, sub, delay = 0, onClick, destLabel }: Any) {
  const n = useCountUp(value ?? 0);
  return <div className={`${p}-stat ${p}-t${tint}${onClick ? ' sg-clickable' : ''}`} style={{ animationDelay: `${delay}s` }}
    {...(onClick ? cp(onClick, destLabel || label) : {})}>
    <span className={`${p}-staticon`}>{icon}</span>
    <div><div className={`${p}-statnum`}>{value == null ? '—' : `${n}${suffix}`}</div>
      <div className={`${p}-statlabel`}>{label}</div>{sub && <div className={`${p}-statsub`}>{sub}</div>}</div></div>;
}
function Hero({ p, plain, grad, sub, art }: Any) {
  return <header className={`${p}-hero`}>{art}
    <h1>{plain ? `${plain} ` : ''}<span className={`${p}-grad`}>{grad}</span></h1><p>{sub}</p></header>;
}
const EmptyBox = ({ p, title, hint }: Any) => <div className={`${p}-empty`}><b>{title}</b>{hint}</div>;

/* Tech skill badge: inline SVG / text initial, brand-ish colours, no hotlinked logos */
function SkillBadge({ p, name, small }: Any) {
  const n = String(name || '').toLowerCase().replace(/[^a-z0-9+#.]/g, '');
  const cls = `${p}-badge${small ? ` ${p}-badge-sm` : ''}`;
  const box = (bg: string, fg: string, inner: Any) =>
    <span className={cls} style={{ background: bg, color: fg }} aria-hidden>{inner}</span>;
  if (n.includes('python')) return box('var(--tint-blue-bg)', 'var(--tint-blue-fg)',
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden><path d="M17 4c-4 0-6 1.8-6 5v4h7v2H9c-2.8 0-4 2.6-4 6s1.2 6 4 6h3v-5c0-3 2-5 5-5h6c2.8 0 4-1.8 4-5V9c0-3.2-2-5-6-5Z" fill="#3776ab" />
      <path d="M17 30c4 0 6-1.8 6-5v-4h-7v-2h9c2.8 0 4-2.6 4-6s-1.2-6-4-6h-3v5c0 3-2 5-5 5h-6c-2.8 0-4 1.8-4 5v3c0 3.2 2 5 6 5Z" fill="#f7c948" opacity=".92" />
      <circle cx="14.5" cy="8.5" r="1.4" fill="#fff" /><circle cx="19.5" cy="25.5" r="1.4" fill="#fff" /></svg>);
  if (n === 'javascript' || n === 'js') return box('#f7df1e', '#171233', 'JS');
  if (n === 'typescript' || n === 'ts') return box('#3178c6', '#fff', 'TS');
  if (n.includes('react')) return box('var(--tint-blue-bg)', 'var(--tint-blue-fg)',
    <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="#0ea5c6" strokeWidth="1.8" aria-hidden>
      <circle cx="18" cy="18" r="2.6" fill="#0ea5c6" stroke="none" />
      <ellipse cx="18" cy="18" rx="15" ry="6" /><ellipse cx="18" cy="18" rx="15" ry="6" transform="rotate(60 18 18)" />
      <ellipse cx="18" cy="18" rx="15" ry="6" transform="rotate(120 18 18)" /></svg>);
  if (n.includes('next')) return box('#171233', '#fff',
    <span style={{ width: 34, height: 34, borderRadius: '50%', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>N</span>);
  if (n.includes('node')) return box('var(--tint-green-bg)', 'var(--tint-green-fg)',
    <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden><path d="M18 3 31 10.5v15L18 33 5 25.5v-15Z" fill="none" stroke="#3c873a" strokeWidth="2.4" strokeLinejoin="round" />
      <text x="18" y="22.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#3c873a">JS</text></svg>);
  if (n.includes('fastapi')) return box('#0aa68a', '#fff',
    <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff" aria-hidden><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5Z" /></svg>);
  if (n.includes('rest') || n.includes('api')) return box('var(--tint-purple-bg)', 'var(--tint-purple-fg)',
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="m12 3 9 5-9 5-9-5Z" fill="#c4b5fd" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" /></svg>);
  if (n.includes('sql') || n.includes('postgres') || n.includes('mysql') || n.includes('database')) return box('var(--tint-blue-bg)', 'var(--tint-blue-fg)', I.db);
  if (n.includes('docker')) return box('var(--tint-blue-bg)', 'var(--tint-blue-fg)', 'Dk');
  if (n.includes('aws') || n.includes('cloud')) return box('#fff3e0', '#e8890c', '☁');
  if (n.includes('llm') || n.includes('ai') || n.includes('ml') || n.includes('rag') || n.includes('agent')) return box('var(--tint-violet-bg)', 'var(--tint-purple-fg)', '✦');
  const grads = ['linear-gradient(135deg,#8b5cf6,#d946ef)', 'linear-gradient(135deg,#0ea5e9,#6366f1)',
    'linear-gradient(135deg,#14b8a6,#22c55e)', 'linear-gradient(135deg,#f59e0b,#ef4444)', 'linear-gradient(135deg,#6366f1,#8b5cf6)'];
  const h = [...String(name || '?')].reduce((a, c) => a + c.charCodeAt(0), 0);
  return box(grads[h % grads.length], '#fff', initials(String(name || '?')));
}

/* ---------- hero illustrations (recreated inline SVG, same palette) ---------- */
const blob = (id: string) => <><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stopColor="#ddd6fe" stopOpacity=".55" /><stop offset="1" stopColor="#fbcfe8" stopOpacity=".35" /></linearGradient></defs>
  <path d="M40 190C90 90 170 40 270 55c95 14 150 60 185 135Z" fill={`url(#${id})`} />
  <path d="M20 205c120-70 300-80 440-25" fill="none" stroke="#c4b5fd" strokeWidth="2" strokeDasharray="3 8" strokeLinecap="round" /></>;
const cap = (x: number, y: number, s = 1) => <g transform={`translate(${x} ${y}) scale(${s})`}>
  <path d="M0-16 62 8 0 32-62 8Z" fill="#3b1470" /><path d="M0-16 62 8 0 32-62 8Z" fill="#5b21b6" opacity=".55" />
  <path d="M-30 19v20c0 9 60 9 60 0V19L0 33Z" fill="#4c1d95" />
  <path d="M52 12v34" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" /><circle cx="52" cy="52" r="6" fill="#f59e0b" /></g>;
const bookStack = (x: number, y: number) => <g transform={`translate(${x} ${y})`}>
  <rect x="-78" y="34" width="160" height="34" rx="9" fill="#6d28d9" /><rect x="-70" y="41" width="144" height="20" rx="5" fill="#fff" />
  <rect x="-78" y="34" width="18" height="34" rx="9" fill="#4c1d95" />
  <rect x="-64" y="2" width="142" height="34" rx="9" fill="#38bdf8" /><rect x="-56" y="9" width="126" height="20" rx="5" fill="#fff" />
  <rect x="-64" y="2" width="16" height="34" rx="8" fill="#0284c7" /></g>;
function TrainingArt() {
  return <svg className="trn-art" viewBox="0 0 470 220" aria-hidden>{blob('trnBlob')}
    {bookStack(300, 128)}{cap(300, 78)}
    <g transform="translate(118 118)"><rect width="58" height="58" rx="15" fill="#fff" opacity=".95" />
      <path d="M24 18l18 11-18 11Z" fill="#a855f7" /></g>
    <g transform="translate(392 42)"><rect width="62" height="58" rx="15" fill="#fff" opacity=".95" />
      <rect x="14" y="30" width="8" height="16" rx="3" fill="#c4b5fd" /><rect x="27" y="20" width="8" height="26" rx="3" fill="#a855f7" />
      <rect x="40" y="12" width="8" height="34" rx="3" fill="#7c3aed" /></g>
    <circle cx="180" cy="52" r="5" fill="#f59e0b" /><circle cx="430" cy="140" r="4" fill="#38bdf8" /></svg>;
}
function AssessmentsArt() {
  return <svg className="asm-art" viewBox="0 0 470 220" aria-hidden>{blob('asmBlob')}
    <g transform="translate(268 18) rotate(4)">
      <rect width="138" height="176" rx="18" fill="#7c3aed" /><rect x="12" y="16" width="114" height="148" rx="12" fill="#fff" />
      <rect x="44" y="-8" width="50" height="26" rx="11" fill="#a855f7" /><circle cx="69" cy="5" r="5" fill="#ede9fe" />
      {[0, 1, 2].map(i => <g key={i} transform={`translate(26 ${42 + i * 40})`}>
        <rect width="24" height="24" rx="7" fill="#14b8a6" /><path d="m6 12.5 4.5 4.5L18 8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="34" y="4" width="52" height="7" rx="3.5" fill="#ddd6fe" /><rect x="34" y="15" width="38" height="6" rx="3" fill="#ede9fe" /></g>)}
    </g>
    <g transform="translate(196 128)"><circle r="34" fill="#fff" stroke="#7c3aed" strokeWidth="7" />
      <path d="M0 0V-20M0 0l13 8" stroke="#4c1d95" strokeWidth="4.5" strokeLinecap="round" /><circle r="4" fill="#a855f7" />
      <rect x="-9" y="-48" width="18" height="10" rx="4" fill="#f59e0b" /></g>
    {cap(408, 150, .72)}<circle cx="150" cy="60" r="5" fill="#f59e0b" /></svg>;
}
function LibraryArt() {
  return <svg className="lib-art" viewBox="0 0 470 220" aria-hidden>{blob('libBlob')}
    <g transform="translate(300 96)">
      <rect x="-92" y="46" width="190" height="44" rx="11" fill="#2563eb" /><rect x="-82" y="55" width="172" height="26" rx="6" fill="#fff" />
      <rect x="-92" y="46" width="22" height="44" rx="11" fill="#1d4ed8" />
      <g transform="rotate(-5)"><rect x="-84" y="-6" width="182" height="48" rx="11" fill="#7c3aed" />
        <rect x="-74" y="4" width="164" height="28" rx="6" fill="#fff" /><rect x="-84" y="-6" width="22" height="48" rx="11" fill="#5b21b6" />
        <path d="M-8 4l-16 14 16 14M34 4l16 14-16 14" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" transform="translate(-12 -16)" />
        <path d="M58 30h20v34l-10-8-10 8Z" fill="#f59e0b" /></g>
    </g>
    <path d="M168 52l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#f59e0b" />
    <path d="M436 66l2.4 7 7 2.4-7 2.4-2.4 7-2.4-7-7-2.4 7-2.4Z" fill="#f59e0b" />
    <circle cx="196" cy="130" r="4.5" fill="#38bdf8" /></svg>;
}
function RolesArt() {
  return <svg className="rol-art" viewBox="0 0 470 220" aria-hidden>{blob('rolBlob')}
    <g transform="translate(232 14) rotate(-3)">
      <rect width="140" height="182" rx="18" fill="#7c3aed" /><rect x="12" y="16" width="116" height="154" rx="12" fill="#fff" />
      <rect x="45" y="-8" width="50" height="26" rx="11" fill="#a855f7" /><circle cx="70" cy="5" r="5" fill="#ede9fe" />
      {[0, 1, 2].map(i => <g key={i} transform={`translate(26 ${44 + i * 42})`}>
        <rect width="25" height="25" rx="7" fill="#7c3aed" /><path d="m6.5 13 4.5 4.5L18.5 8.5" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="35" y="4" width="54" height="7" rx="3.5" fill="#ddd6fe" /><rect x="35" y="15" width="40" height="6" rx="3" fill="#ede9fe" /></g>)}
    </g>
    <g transform="translate(404 152)"><circle r="46" fill="#ede9fe" /><circle r="46" fill="none" stroke="#7c3aed" strokeWidth="9" />
      <circle r="29" fill="#fff" /><circle r="29" fill="none" stroke="#a855f7" strokeWidth="8" />
      <circle r="13" fill="#7c3aed" /><circle r="5" fill="#fff" />
      <path d="M4-4 44-44" stroke="#f59e0b" strokeWidth="6" strokeLinecap="round" />
      <path d="M44-44l-16 2 6 6-6 6 16-2Z" fill="#f59e0b" transform="translate(2 -4)" /></g>
    <circle cx="170" cy="56" r="5" fill="#f59e0b" /></svg>;
}

/* Training Plans: pick a person + learning resources */
const RES_FILTERS = [
  { key: 'all', label: 'All Resources', icon: I.box },
  { key: 'internal', label: 'Internal Modules', icon: I.layers },
  { key: 'course', label: 'Courses', icon: I.play },
  { key: 'cert', label: 'Certifications', icon: I.award },
  { key: 'other', label: 'Resources', icon: I.book },
];
const resKind = (t: string) => {
  const s = String(t || '').toLowerCase();
  if (s.includes('internal') || s.includes('module')) return 'internal';
  if (s.includes('cert')) return 'cert';
  if (s.includes('course')) return 'course';
  return 'other';
};
const typeLabel = (t: string) => String(t || 'Resource').replace(/_/g, ' ')
  .replace(/\b\w/g, c => c.toUpperCase()).replace(/Module$/, 'Module');
const levelBars = (d: string) => {
  const s = String(d || '').toLowerCase();
  const filled = s.includes('expert') || s.includes('advanced') ? 3 : s.includes('beginner') || s.includes('basic') ? 1 : 2;
  return <svg className="trn-levelbars" width="26" height="22" viewBox="0 0 26 22" aria-hidden>
    {[0, 1, 2].map(i => <rect key={i} x={2 + i * 8} y={14 - i * 6} width="5.5" height={6 + i * 6} rx="2.4"
      fill={i < filled ? '#a855f7' : '#e9d5ff'} />)}</svg>;
};

export function Training({ user, go, params }: Any) {
  const emps = useFetch(() => get('/employees'));
  const res = useFetch(() => get('/learning-resources'));
  const own = user.role === 'employee' && user.employee_id != null ? String(user.employee_id) : '';
  const [draft, setDraft] = useState(own); const [sel, setSel] = useState(own);
  const [showRes, setShowRes] = useState(false); const [filter, setFilter] = useState('all');
  const plans = useFetch(() => sel ? get(`/employees/${sel}/learning-plans`) : Promise.resolve([]), [sel]);
  const resources = asList(res.data).filter((r: Any) => filter === 'all' || resKind(r.type) === filter);
  const selName = asList(emps.data).find((e: Any) => String(e.id) === String(sel))?.full_name;
  /* Deep links: planEmpId preselects + loads that person's plan; skill/section land on resources. */
  useEffect(() => {
    if (!params) return;
    if (params.planEmpId != null) {
      setDraft(String(params.planEmpId)); setSel(String(params.planEmpId));
      scrollFlash('trn-plan', 500);
    } else if (params.skill) { setFilter('all'); scrollFlash('trn-res-' + slug(params.skill), 650); }
    else if (params.section) { setFilter('all'); scrollFlash('trn-' + params.section, 450); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  return <div className="trn-page">
    <Hero p="trn" plain="Training" grad="Plans" art={<TrainingArt />}
      sub="Personal learning plans that target each person's biggest gaps first, plus your library of courses and resources." />
    <section className="trn-card" id="trn-plan">
      <div className="trn-planrow sg-clickable"
        {...cp(sel ? () => go('People', { empId: Number(sel) }) : () => go('People', { people: 'all' }),
          sel ? `Go to ${selName || 'this person'} in People` : 'Go to People to choose a person')}>
        <span className="trn-headicon">{I.people}</span>
        <div className="trn-grow"><div className="trn-cardhead"><h2>View a person's plan</h2></div>
          <p style={{ fontSize: 13.5, color: 'var(--sg-muted)', marginTop: 2 }}>
            {user.role === 'employee' ? 'Your personalised training plan, targeting your biggest gaps first.'
              : 'Choose a team member to see their personalized training plan.'}</p></div>
        {user.role !== 'employee' && <>
          <div className="trn-selectwrap">{I.person}
            <select className="trn-select" value={draft} onClick={stop} onChange={e => setDraft(e.target.value)} aria-label="Choose a person">
              <option value="">Choose a person…</option>
              {asList(emps.data).map((e: Any) => <option key={e.id} value={e.id}>{e.full_name}{e.department ? ` (${e.department})` : ''}</option>)}
            </select></div>
          <button className="trn-btn" disabled={!draft} onClick={e => { stop(e); setSel(draft); scrollFlash('trn-plan', 120); }}>View Plan {I.arrow}</button></>}
      </div>
      {sel
        ? <div className="trn-plandisplay">{plans.error ? <ErrorBox error={plans.error} retry={plans.reload} />
            : plans.loading ? <Loading />
            : <PlanList plans={asList(plans.data)} canEdit={user.role !== 'employee'} reload={plans.reload} go={go} empId={sel ? Number(sel) : undefined} />}</div>
        : <div className="sg-clickable" {...cp(() => go('People', { people: 'all' }), 'Go to People to choose a person')}>
            <EmptyBox p="trn" title="No person chosen yet" hint="Choose a person, then generate a plan from their confirmed gaps." /></div>}
    </section>
    <div className="trn-reshead" id="trn-resources" style={{ animation: 'mgUp .6s .1s ease both' }}>
      <span className="trn-resicon">{I.book}</span>
      <div><h2>Learning Resources</h2><p>A curated library of courses and resources to close skill gaps across your team.</p></div>
      <span className="trn-sp" />
      {user.role !== 'employee' && <button className="trn-btn" onClick={() => setShowRes(true)}>{I.plus} Add Resource</button>}
    </div>
    <div className="trn-pills" role="tablist" aria-label="Filter resources">
      {RES_FILTERS.map(f => <button key={f.key} role="tab" aria-selected={filter === f.key}
        className={`trn-pill${filter === f.key ? ' on' : ''}`} onClick={() => setFilter(f.key)}>{f.icon}{f.label}</button>)}
    </div>
    <ErrorBox error={res.error} retry={res.reload} />
    {emps.error && user.role !== 'employee' && <ErrorBox error={`Could not load people: ${emps.error}`} retry={emps.reload} />}
    {res.loading ? <Loading /> : resources.length
      ? <ul className="trn-resgrid" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {resources.map((r: Any, i: number) => <li key={r.id} id={`trn-res-${slug(r.skill_name || r.title)}`}
            className="trn-rescard sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
            {...cp(() => user.role === 'employee'
                ? toast('The Skills Library is for HR and managers — this resource is part of your training')
                : go('Skills Library', { skill: r.skill_name || r.title }),
              user.role === 'employee' ? `${r.title} resource` : `Go to ${r.skill_name || r.title} in the Skills Library`)}>
            <SkillBadge p="trn" name={r.skill_name || r.title} />
            <div style={{ minWidth: 0 }}>
              <p className="trn-restitle">{/^https?:\/\//i.test(r.url || '')
                ? <a href={r.url} target="_blank" rel="noreferrer" onClick={stop}>{r.title}</a> : r.title}</p>
              <p className="trn-resmeta">{r.skill_name && <b>{r.skill_name}</b>}
                {[typeLabel(r.type), r.duration, r.difficulty].filter(Boolean).map((m: string) => <span key={m}> · {m}</span>)}</p>
            </div>{levelBars(r.difficulty)}</li>)}
        </ul>
      : <section className={`trn-card${user.role !== 'employee' ? ' sg-clickable' : ''}`}
          {...(user.role !== 'employee' ? cp(() => setShowRes(true), 'Add a learning resource') : {})}><EmptyBox p="trn"
          title={asList(res.data).length ? 'Nothing in this category yet' : 'No resources yet'}
          hint="Add courses, videos or reading that plans can recommend." /></section>}
    {showRes && <SimpleForm title="Add a learning resource" close={() => setShowRes(false)}
      initial={{ type: 'internal_module', difficulty: 'Intermediate' }}
      fields={[['title', 'Title *'], ['skill_name', 'Skill it teaches *'],
        ['type', 'Type', 'select', [['internal_module', 'Internal module'], ['course', 'Course'], ['certification', 'Certification'], ['video', 'Video'], ['book', 'Book / reading'], ['other', 'Other resource']]],
        ['duration', 'Duration (e.g. 4 hours)'],
        ['difficulty', 'Difficulty', 'select', [['Beginner', 'Beginner'], ['Intermediate', 'Intermediate'], ['Advanced', 'Advanced']]],
        ['url', 'Link (optional)', 'url']]}
      submit={async (f: Any) => { await post('/learning-resources', f); toast('Resource added'); res.reload(); }} />}
  </div>;
}

export function SimpleForm({ title, fields, submit, close, initial = {} }: Any) {
  useEscape(close);
  const [f, setF] = useState<Any>(initial); const [busy, setBusy] = useState(false);
  return <Modal title={title} onClose={close}><form className="mgf-form" onSubmit={async e => {
    e.preventDefault();
    const missing = fields.filter(([k, label]: Any) => label.includes('*') && !String(f[k] ?? '').trim());
    if (missing.length) { toast(`Please fill in: ${missing.map(([, l]: Any) => l.replace(' *', '')).join(', ')}`, 'err'); return; }
    const clean: Any = { ...f };
    Object.keys(clean).forEach(k => { if (typeof clean[k] === 'string') clean[k] = clean[k].trim(); });
    setBusy(true); try { await submit(clean); close(); } catch (err) { errToast(err); } finally { setBusy(false); } }}>
    {fields.map(([k, label, type, options]: Any) => <Field key={k} label={label}>
      {type === 'textarea' ? <Textarea rows={3} value={f[k] || ''} onChange={(e: Any) => setF({ ...f, [k]: e.target.value })} />
      : type === 'level' ? <Select value={f[k] ?? 3} onChange={(e: Any) => setF({ ...f, [k]: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select>
      : type === 'select' ? <Select value={f[k] ?? options?.[0]?.[0] ?? ''} onChange={(e: Any) => setF({ ...f, [k]: e.target.value })}>
          {(options || []).map(([v, l]: Any) => <option key={v} value={v}>{l}</option>)}</Select>
      : <Input required={label.includes('*')} type={type || 'text'} value={f[k] || ''} onChange={(e: Any) => setF({ ...f, [k]: e.target.value })} />}</Field>)}
    <div className="mgf-actions"><Btn variant="secondary" onClick={close}>Cancel</Btn>
      <Btn type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Btn></div></form></Modal>;
}

/* Assessments */
export function Assessments({ user, go, params }: Any) {
  const list = useFetch(() => get('/assessments'));
  const emps = useFetch(() => get('/employees'));
  const [create, setCreate] = useState(false); const [assign, setAssign] = useState<Any>(null);
  const [attempt, setAttempt] = useState<Any>(null); const [answers, setAnswers] = useState<Any>({});
  const [result, setResult] = useState<Any>(null); const [menu, setMenu] = useState<Any>(null);
  const [refresh, setRefresh] = useState(0); const [attemptFilter, setAttemptFilter] = useState('all');
  const [assigning, setAssigning] = useState<Any>(null); const [submitting, setSubmitting] = useState(false);
  /* No org-wide attempts endpoint exists; attempts are listable per employee
     (GET /employees/{id}/assessments, status: assigned | scored | needs_human_review). */
  const attempts = useFetch(async () => {
    const es = asList(emps.data); if (!es.length) return [];
    const all = await Promise.all(es.map((e: Any) => get(`/employees/${e.id}/assessments`).catch(() => [])));
    return all.flatMap((x: Any, i: number) => asList(x).map((a: Any) =>
      ({ ...a, employee_id: es[i].id, employee_name: es[i].full_name })));
  }, [emps.data, refresh]);
  const rows = asList(attempts.data);
  const inProgress = rows.filter((a: Any) => a.status === 'assigned').length;
  const needsReview = rows.filter((a: Any) => a.status === 'needs_human_review').length;
  const completed = rows.filter((a: Any) => a.status === 'scored' || a.status === 'needs_human_review').length;
  const shownAttempts = rows.filter((a: Any) => attemptFilter === 'all' ? true
    : attemptFilter === 'completed' ? (a.status === 'scored' || a.status === 'needs_human_review')
    : a.status === attemptFilter);
  const goAttempts = (f: string) => { setAttemptFilter(f); scrollFlash('asm-attempts', 80); };
  const statusLabel = (st: string) => st === 'assigned' ? 'In progress'
    : st === 'needs_human_review' ? 'Needs review' : st === 'scored' ? 'Completed' : st;
  /* Deep links: status filters the attempts list; section/skill land on the right row. */
  useEffect(() => {
    if (!params) return;
    if (params.status) {
      const map: Any = { in_progress: 'assigned', assigned: 'assigned', completed: 'completed',
        scored: 'completed', needs_review: 'needs_human_review', needs_human_review: 'needs_human_review' };
      setAttemptFilter(map[params.status] || 'all'); scrollFlash('asm-attempts', 600);
    } else { setAttemptFilter('all'); if (params.skill) scrollFlash('asm-row-' + slug(params.skill), 600);
      else if (params.section) scrollFlash('asm-' + params.section, 500); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  useEscape(() => { setMenu(null); setAssign(null); if (!submitting) setAttempt(null); }, !!(menu || assign || attempt));
  const doAssign = async (e: Any) => {
    if (assigning) return; setAssigning(e.id);
    try {
      const r = await post(`/assessments/${assign.id}/assign`, { employee_id: e.id });
      toast(`Assigned to ${e.full_name}`); setAssign(null); setRefresh(x => x + 1);
      if (r.attempt_id) startAttempt(r.attempt_id);
    } catch (err) { errToast(err); } finally { setAssigning(null); }
  };
  const startAttempt = async (attemptId: number) => {
    try { setAttempt(await get(`/assessment-attempts/${attemptId}`)); setAnswers({}); setResult(null); } catch (e) { errToast(e); }
  };
  return <div className="asm-page">
    <Hero p="asm" plain="" grad="Assessments" art={<AssessmentsArt />}
      sub="Short checks that verify a skill fairly — multiple-choice and real-work scenarios. Open answers are flagged for a human to review." />
    <div className="asm-stats">
      <Stat p="asm" tint={0} icon={I.layers} value={list.loading ? null : asList(list.data).length}
        label="Total Assessments" sub="available to assign"
        onClick={() => scrollFlash('asm-list', 60)} destLabel="See available assessments below" />
      <Stat p="asm" tint={1} icon={I.people} value={attempts.loading ? null : inProgress}
        label="In Progress" sub="assigned, not yet submitted" delay={0.07}
        onClick={() => goAttempts('assigned')} destLabel="See attempts in progress" />
      <Stat p="asm" tint={2} icon={I.check} value={attempts.loading ? null : completed}
        label="Completed" sub="submitted attempts" delay={0.14}
        onClick={() => goAttempts('completed')} destLabel="See completed attempts" />
      <Stat p="asm" tint={3} icon={I.flag} value={attempts.loading ? null : needsReview}
        label="Needs Review" sub="written answers awaiting review" delay={0.21}
        onClick={() => goAttempts('needs_human_review')} destLabel="See attempts needing review" />
    </div>
    <section className="asm-card" id="asm-list" style={{ animationDelay: '.15s' }}>
      <div className="asm-cardhead">
        <span className="asm-headicon">{I.clip}</span>
        <div><h2>Available Assessments</h2><p>Assess and validate skills with flexible, role-relevant checks.</p></div>
        <span className="asm-sp" />
        {user.role !== 'employee' && <button className="asm-btn" onClick={() => setCreate(true)}>{I.plus} Create Assessment</button>}
      </div>
      <ErrorBox error={list.error} retry={list.reload} />
      {list.loading ? <Loading /> : asList(list.data).length
        ? <ul className="asm-rows" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {asList(list.data).map((a: Any, i: number) => <li key={a.id} id={`asm-row-${slug(a.skill_name || a.title)}`}
              className="asm-row sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
              {...cp(a.skill_name && user.role !== 'employee' ? () => go('Skills Library', { skill: a.skill_name })
                  : () => user.role !== 'employee' && setAssign(a),
                a.skill_name && user.role !== 'employee' ? `Go to ${a.skill_name} in the Skills Library`
                  : user.role === 'employee' ? `${a.title} assessment` : `Assign ${a.title}`)}>
              <SkillBadge p="asm" name={a.skill_name || a.title} />
              <div style={{ minWidth: 0 }}>
                <p className="asm-rowtitle">{a.title}</p>
                <div className="asm-rowmeta">
                  {a.skill_name && user.role !== 'employee' && <button type="button" className="asm-chip asm-chip-skill asm-chipbtn"
                    onClick={e => { stop(e); go('Skills Library', { skill: a.skill_name }); }}
                    title={`Go to ${a.skill_name} in the Skills Library`}>{a.skill_name}</button>}
                  {a.skill_name && user.role === 'employee' && <span className="asm-chip asm-chip-skill">{a.skill_name}</span>}
                  <span className="asm-chip">{LEVELS[a.level] || a.level}</span>
                  <span className="asm-qcount">{I.list}{a.question_count} questions</span>
                </div></div>
              <span className="asm-sp" />
              {user.role !== 'employee' && <button className="asm-pillbtn" onClick={e => { stop(e); setAssign(a); }}>{I.people} Assign to someone</button>}
              <span className="asm-kebabwrap">
                <button className="asm-kebab" aria-label={`More actions for ${a.title}`}
                  onClick={e => { stop(e); setMenu(menu === a.id ? null : a.id); }}>{I.kebab}</button>
                {menu === a.id && <span className="asm-menu">
                  {user.role !== 'employee' && <button onClick={e => { stop(e); setMenu(null); setAssign(a); }}>Assign to someone</button>}
                  <button onClick={e => { stop(e); setMenu(null); toast(`${a.title} · ${a.skill_name || ''} · ${LEVELS[a.level] || a.level} · ${a.question_count} questions${a.version ? ` · version ${a.version}` : ''}`); }}>View details</button>
                </span>}</span>
            </li>)}
          </ul>
        : <div className={user.role !== 'employee' ? 'sg-clickable' : ''}
            {...(user.role !== 'employee' ? cp(() => setCreate(true), 'Create an assessment') : {})}>
            <EmptyBox p="asm" title="No assessments yet" hint="Create one to verify a skill instead of guessing." /></div>}
    </section>
    <section className="asm-card" id="asm-attempts" style={{ animationDelay: '.22s' }}>
      <div className="asm-cardhead">
        <span className="asm-headicon">{I.people}</span>
        <div><h2>Attempts</h2><p>Who has been assigned what, and where each attempt stands. Click a person to open them.</p></div>
        <span className="asm-sp" />
        <span className="asm-filterrow" role="tablist" aria-label="Filter attempts">
          {[['all', 'All'], ['assigned', 'In progress'], ['completed', 'Completed'], ['needs_human_review', 'Needs review']]
            .map(([k, label]) => <button key={k} role="tab" aria-selected={attemptFilter === k}
              className={`asm-filterbtn${attemptFilter === k ? ' on' : ''}`}
              onClick={() => setAttemptFilter(k)}>{label}</button>)}
        </span>
      </div>
      {emps.error ? <ErrorBox error={`Could not load people, so attempts cannot be listed: ${emps.error}`} retry={emps.reload} />
      : attempts.loading ? <Loading /> : shownAttempts.length
        ? <ul className="asm-rows" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {shownAttempts.map((a: Any, i: number) => <li key={a.attempt_id ?? i}
              className="asm-row sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
              {...cp(() => go('People', { empId: a.employee_id }),
                `Go to ${a.employee_name || 'this person'} in People`)}>
              <span className="asm-ava">{initials(a.employee_name || '?')}</span>
              <div style={{ minWidth: 0 }}>
                <p className="asm-rowtitle">{a.employee_name}</p>
                <div className="asm-rowmeta">
                  <span>{a.title}</span>
                  {a.skill_name && <span className="asm-chip asm-chip-skill">{a.skill_name}</span>}
                  <span className="asm-chip">{statusLabel(a.status)}</span>
                  {a.score != null && <span className="asm-qcount">{Math.round(a.score)}%</span>}
                </div></div>
              <span className="asm-sp" />
              <button className="asm-pillbtn" onClick={e => { stop(e); startAttempt(a.attempt_id); }}>
                {a.status === 'assigned' ? 'Open attempt' : 'View attempt'}</button>
            </li>)}
          </ul>
        : <EmptyBox p="asm" title={rows.length ? 'No attempts with this status' : 'No attempts yet'}
            hint={rows.length ? 'Try a different filter above.' : 'Assign an assessment above and attempts will appear here.'} />}
    </section>
    {assign && <Modal title={`Assign “${assign.title}”`} onClose={() => setAssign(null)}>
      <p className="text-sm text-slate-600 mb-3">Choose who should take it. You can also open it straight away to try it yourself.</p>
      <div className="space-y-2 max-h-72 overflow-auto">{asList(emps.data).map((e: Any) =>
        <div key={e.id} className="asm-assignrow sg-clickable"
          {...cp(() => doAssign(e), `Assign to ${e.full_name}`)}>
          <span className="asm-ava">{initials(e.full_name)}</span>
          <span style={{ fontWeight: 600, color: 'var(--sg-text)', fontSize: 14 }}>{e.full_name}</span>
          <span className="asm-sp" />
          <Btn disabled={!!assigning} onClick={(ev: Any) => { stop(ev); doAssign(e); }}>
            {assigning === e.id ? 'Assigning…' : 'Assign'}</Btn></div>)}
      {!asList(emps.data).length && <p className="text-sm text-slate-600">No people to assign to yet — add someone on the People page first.</p>}
      </div></Modal>}
    {attempt && <Modal title={attempt.title || 'Assessment'} wide onClose={() => setAttempt(null)}>
      {!result && attempt.status && attempt.status !== 'assigned' ? <div className="asm-result">
        <span className="asm-resulticon">{attempt.score == null || attempt.score >= 70 ? I.check : I.book}</span>
        <p className="asm-resultscore">{attempt.score == null ? 'Submitted' : `${Math.round(attempt.score)}%`}</p>
        <p className="text-sm text-slate-600 mt-1">{attempt.feedback || ''}</p>
        {attempt.status === 'needs_human_review' && <p className="mt-2"><Badge tone="amber">Some answers need a human to review them</Badge></p>}
        <p className="text-sm text-slate-600 mt-2">This attempt has already been submitted, so it cannot be answered again. Assign it again for a fresh attempt.</p>
        <Btn className="mt-4" onClick={() => setAttempt(null)}>Done</Btn></div>
      : result ? <div className="asm-result">
        <span className="asm-resulticon">{result.score == null || result.score >= 70 ? I.check : I.book}</span>
        <p className="asm-resultscore">{result.score == null ? 'Submitted' : `${Math.round(result.score)}%`}</p>
        <p className="text-sm text-slate-600 mt-1">{result.feedback || ''}</p>
        {result.needs_human_review && <p className="mt-2"><Badge tone="amber">Some answers need a human to review them</Badge></p>}
        <Btn className="mt-4" onClick={() => setAttempt(null)}>Done</Btn></div>
      : <form className="space-y-5" onSubmit={async e => { e.preventDefault();
          const qs = attempt.questions || [];
          const unanswered = qs.filter((q: Any) => answers[q.id] === undefined || answers[q.id] === '' ||
            (typeof answers[q.id] === 'string' && !answers[q.id].trim()));
          if (unanswered.length) { toast(`Please answer all questions — ${unanswered.length} still blank`, 'err'); return; }
          if (!qs.length) { toast('This assessment has no questions to submit', 'err'); return; }
          setSubmitting(true);
          try { setResult(await post(`/assessment-attempts/${attempt.id}/submit`, { answers })); setRefresh(x => x + 1); }
          catch (err) { errToast(err); } finally { setSubmitting(false); } }}>
        {(attempt.questions || []).map((q: Any, i: number) => <fieldset key={q.id}>
          <legend className="font-medium text-sm">{i + 1}. {q.prompt} <Badge>{q.type === 'mcq' ? 'Choose one' : 'Scenario'}</Badge></legend>
          {q.type === 'mcq' && q.options?.length ? <div className="mt-2 space-y-1.5">
            {q.options.map((o: string, oi: number) => <label key={oi} className={`asm-opt${answers[q.id] === oi ? ' on' : ''}`}>
              <input type="radio" name={`q${q.id}`} checked={answers[q.id] === oi} onChange={() => setAnswers({ ...answers, [q.id]: oi })} />{o}</label>)}</div>
          : <Textarea rows={4} className="mt-2" placeholder="Write your answer…" value={answers[q.id] || ''}
              onChange={(e: Any) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
        </fieldset>)}
        <div className="asm-actions"><Btn type="submit" disabled={submitting}>{submitting ? 'Submitting…' : 'Submit answers'}</Btn></div></form>}
    </Modal>}
    {create && <CreateAssessment close={() => setCreate(false)} done={() => { setCreate(false); list.reload(); }} />}
  </div>;
}

function CreateAssessment({ close, done }: Any) {
  useEscape(close);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState<Any>({ title: '', skill_name: '', level: 3 });
  const [qs, setQs] = useState<Any[]>([{ type: 'mcq', prompt: '', options: ['', '', '', ''], correct_index: 0, rubric: '' }]);
  const setQ = (i: number, patch: Any) => setQs(qs.map((q, j) => j === i ? { ...q, ...patch } : q));
  return <Modal title="Create an assessment" wide onClose={close}>
    <form className="space-y-4" onSubmit={async e => { e.preventDefault();
      if (!f.title.trim() || !f.skill_name.trim()) { toast('Title and skill are required', 'err'); return; }
      for (let i = 0; i < qs.length; i++) {
        const q = qs[i];
        if (!q.prompt.trim()) { toast(`Question ${i + 1} needs a prompt`, 'err'); return; }
        if (q.type === 'mcq' && q.options.some((o: string) => !o.trim())) {
          toast(`Question ${i + 1}: fill in all four options (the ticked one is the correct answer)`, 'err'); return; }
      }
      setBusy(true);
      try { await post('/assessments', { title: f.title.trim(), skill_name: f.skill_name.trim(), level: Number(f.level),
          questions: qs.map(q => ({ ...q, prompt: q.prompt.trim(),
            options: q.type === 'mcq' ? q.options.map((o: string) => o.trim()) : [] })) });
        toast('Assessment created'); done(); }
      catch (err) { errToast(err); } finally { setBusy(false); } }}>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Title *"><Input required value={f.title} onChange={(e: Any) => setF({ ...f, title: e.target.value })} placeholder="e.g. SQL basics check" /></Field>
        <Field label="Skill *"><Input required value={f.skill_name} onChange={(e: Any) => setF({ ...f, skill_name: e.target.value })} /></Field>
        <Field label="Level"><Select value={f.level} onChange={(e: Any) => setF({ ...f, level: e.target.value })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field></div>
      {qs.map((q, i) => <div key={i} className="asm-qbox">
        <div className="flex gap-2 items-center flex-wrap"><b className="text-sm" style={{ color: 'var(--sg-text)' }}>Question {i + 1}</b>
          <Select className="!w-auto" value={q.type} onChange={(e: Any) => setQ(i, { type: e.target.value })}>
            <option value="mcq">Multiple choice</option><option value="scenario">Scenario (written answer)</option></Select>
          {qs.length > 1 && <Btn variant="ghost" onClick={() => setQs(qs.filter((_, j) => j !== i))}>Remove</Btn>}</div>
        <Input required placeholder="Question…" value={q.prompt} onChange={(e: Any) => setQ(i, { prompt: e.target.value })} />
        {q.type === 'mcq' ? q.options.map((o: string, oi: number) =>
          <label key={oi} className={`asm-opt${q.correct_index === oi ? ' on' : ''}`}>
            <input type="radio" name={`correct${i}`} checked={q.correct_index === oi} onChange={() => setQ(i, { correct_index: oi })} title="Correct answer" />
            <Input placeholder={`Option ${oi + 1}${oi === q.correct_index ? ' (correct ✓)' : ''}`} value={o}
              onChange={(e: Any) => setQ(i, { options: q.options.map((x: string, j: number) => j === oi ? e.target.value : x) })} /></label>)
        : <Textarea rows={2} placeholder="What a good answer should cover (marking guide)…" value={q.rubric}
            onChange={(e: Any) => setQ(i, { rubric: e.target.value })} />}
      </div>)}
      <Btn variant="secondary" onClick={() => setQs([...qs, { type: 'mcq', prompt: '', options: ['', '', '', ''], correct_index: 0, rubric: '' }])}>+ Add question</Btn>
      <div className="asm-actions"><Btn variant="secondary" onClick={close}>Cancel</Btn>
        <Btn type="submit" disabled={busy}>{busy ? 'Creating…' : 'Create assessment'}</Btn></div>
    </form></Modal>;
}

/* Skills Library */
const catIcon = (cat: string) => {
  const s = cat.toLowerCase();
  if (s.includes('front') || s.includes('ui') || s.includes('web')) return I.monitor;
  if (s.includes('back') || s.includes('server') || s.includes('api')) return I.server;
  if (s.includes('data') || s.includes('database')) return I.db;
  if (s.includes('ai') || s.includes('ml') || s.includes('llm')) return I.cpu;
  if (s.includes('devops') || s.includes('cloud') || s.includes('infra')) return I.layers;
  return I.code;
};
export function SkillsLibrary({ user, go, params }: Any) {
  const canEditSkills = ['super_admin','org_admin','hr_manager'].includes(user?.role);
  const skills = useFetch(() => get('/skills'));
  const cats = useFetch(() => get('/skill-categories').catch(() => []));
  const [q, setQ] = useState(''); const [add, setAdd] = useState(false); const [addCat, setAddCat] = useState(false);
  const [closed, setClosed] = useState<Any>({}); const [menu, setMenu] = useState<Any>(null); const [detail, setDetail] = useState<Any>(null);
  const [editSkill, setEditSkill] = useState<Any>(null);
  useEscape(() => { setMenu(null); setDetail(null); }, !!(menu || detail));
  /* Mapped Roles: roles that actually have skills mapped (competencies), via /job-roles + per-role competencies. */
  const mapped = useFetch(async () => {
    const roles = asList(await get('/job-roles').catch(() => []));
    if (!roles.length) return 0;
    const comps = await Promise.all(roles.map((r: Any) =>
      (r.competency_count != null ? Promise.resolve(r.competency_count)
        : get(`/job-roles/${r.id}/competencies`).then((c: Any) => asList(c).length))));
    return comps.filter((n: number) => n > 0).length;
  });
  const all = asList(skills.data);
  const rows = all.filter((s: Any) => !q ||
    `${s.name} ${s.category || ''} ${s.description || ''} ${(Array.isArray(s.aliases) ? s.aliases : [s.aliases]).filter(Boolean).join(' ')}`
      .toLowerCase().includes(q.toLowerCase()));
  const catNames = new Set([...all.map((s: Any) => s.category || 'Other'),
    ...asList(cats.data).map((c: Any) => typeof c === 'string' ? c : c.name).filter(Boolean)]);
  const grouped: Any = {};
  if (!q) catNames.forEach(c => { grouped[c] = []; }); // empty categories still show, so the count matches the sections
  rows.forEach((s: Any) => { (grouped[s.category || 'Other'] ||= []).push(s); });
  const withAliases = all.filter((s: Any) => (Array.isArray(s.aliases) ? s.aliases.length : s.aliases)).length;
  const standardized = all.length ? Math.round(100 * withAliases / all.length) : 0;
  const firstCat = Object.keys(grouped)[0];
  /* Deep links: skill/q set the search + expand + flash the card; category expands + flashes. */
  useEffect(() => {
    if (!params || skills.loading) return;
    if (params.skill) {
      setQ(params.skill);
      const hit = all.find((x: Any) => x.name?.toLowerCase() === String(params.skill).toLowerCase());
      if (hit) setClosed((c: Any) => ({ ...c, [hit.category || 'Other']: false }));
      scrollFlash('lib-skill-' + slug(params.skill), 650);
    } else if (params.q) { setQ(params.q); scrollFlash('lib-list', 550); }
    else if (params.category) { setQ('');
      setClosed((c: Any) => ({ ...c, [params.category]: false }));
      scrollFlash('lib-cat-' + slug(params.category), 600);
    } else if (params.section) { setQ(''); scrollFlash('lib-' + params.section, 500); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, skills.loading]);
  return <div className="lib-page">
    <Hero p="lib" plain="Skills" grad="Library" art={<LibraryArt />}
      sub="The shared list of skills your organisation tracks, grouped by category. “Also called” names help us spot the same skill written differently on resumes." />
    <div className="lib-stats">
      <Stat p="lib" tint={0} icon={I.layers} value={skills.loading ? null : all.length} label="Total Skills"
        onClick={() => { setQ(''); scrollFlash('lib-list', 80); }} destLabel="See all skills below" />
      <Stat p="lib" tint={1} icon={I.grid} value={skills.loading ? null : catNames.size} label="Categories" delay={0.07}
        onClick={() => { setQ(''); if (firstCat) { setClosed((c: Any) => ({ ...c, [firstCat]: false }));
          scrollFlash('lib-cat-' + slug(firstCat), 150); } else scrollFlash('lib-list', 80); }}
        destLabel="Jump to the first skill category" />
      <Stat p="lib" tint={2} icon={I.people} value={mapped.loading ? null : (mapped.data ?? 0)}
        label="Mapped Roles" sub="roles with skills mapped" delay={0.14}
        onClick={() => go('Role Requirements', { section: 'yours' })} destLabel="Go to Role Requirements" />
      <Stat p="lib" tint={3} icon={I.trend} value={skills.loading ? null : standardized} suffix="%"
        label="Standardized" sub="skills with “also called” names" delay={0.21}
        onClick={() => { setQ(''); scrollFlash('lib-list', 80); }} destLabel="See standardized skills below" />
    </div>
    <div className="lib-toolbar" id="lib-list">
      <div className="lib-searchwrap">{I.search}
        <input className="lib-search" placeholder="Search skills…" aria-label="Search skills"
          value={q} onChange={e => setQ(e.target.value)} /></div>
      <span className="lib-sp" />
      {canEditSkills && <><button className="lib-btn2" onClick={() => setAddCat(true)}>{I.tag} Category</button>
      <button className="lib-btn" onClick={() => setAdd(true)}>{I.plus} Add Skill</button></>}
    </div>
    <ErrorBox error={skills.error} retry={skills.reload} />
    {skills.loading ? <Loading /> : rows.length
      ? Object.entries(grouped).map(([cat, items]: Any, ci: number) => {
          const isClosed = !q && !!closed[cat];
          return <section key={cat} id={`lib-cat-${slug(cat)}`} className={`lib-cat lib-cat${ci % 5}${isClosed ? ' closed' : ''}`}
            style={{ animationDelay: `${Math.min(ci, 6) * 0.07}s` }}>
            <button className="lib-cathead" aria-expanded={!isClosed}
              onClick={() => setClosed({ ...closed, [cat]: !closed[cat] })}>
              <span className="lib-caticon">{catIcon(cat)}</span><h2>{cat}</h2>
              <span className="lib-catcount">{items.length} Skill{items.length === 1 ? '' : 's'}</span>
              <span className="lib-chev">{I.chev}</span></button>
            <div className="lib-catbody"><div className="lib-catinner">
              {!items.length && <p className="lib-skilldesc" style={{ padding: '4px 2px 10px' }}>
                No skills in this category yet — use Add Skill and choose this category.</p>}
              <ul className="lib-skillgrid" style={{ listStyle: 'none', margin: 0 }}>
                {items.map((s: Any, i: number) => <li key={s.id} id={`lib-skill-${slug(s.name)}`}
                  className="lib-skill sg-clickable" style={{ animationDelay: `${Math.min(i, 9) * 0.05}s` }}
                  {...cp(() => go('Role Requirements', { skill: s.name }),
                    `Go to roles that use ${s.name}`)}>
                  <SkillBadge p="lib" name={s.name} />
                  <div style={{ minWidth: 0 }}>
                    <p className="lib-skillname">{s.name}</p>
                    <p className="lib-skillsub">{s.name} ({s.category || 'Other'})</p>
                    {s.description && <p className="lib-skilldesc">{s.description}</p>}
                    {!!s.aliases?.length && <p className="lib-alias">Also called: {(Array.isArray(s.aliases) ? s.aliases : [s.aliases])
                      .map((al: string) => <button key={al} type="button" className="lib-aliaschip"
                        onClick={e => { stop(e); setQ(al); }} title={`Search for ${al}`}>{al}</button>)}</p>}
                  </div>
                  <span className="lib-kebabwrap">
                    <button className="lib-kebab" aria-label={`More actions for ${s.name}`}
                      onClick={e => { stop(e); setMenu(menu === s.id ? null : s.id); }}>{I.kebab}</button>
                    {menu === s.id && <span className="lib-menu">
                      <button onClick={e => { stop(e); setMenu(null); setDetail(s); }}>View details</button>
                      {canEditSkills && <button onClick={e => { stop(e); setMenu(null); setEditSkill(s); }}>Edit skill</button>}
                      {canEditSkills && <button onClick={async e => { stop(e); setMenu(null); if (!window.confirm(`Delete skill “${s.name}”? Skills in use by roles or people cannot be deleted.`)) return; try { await del(`/skills/${s.id}`); toast(`Skill “${s.name}” deleted`); skills.reload(); cats.reload(); } catch (err) { errToast(err); } }}>Delete skill</button>}
                      <button onClick={e => { stop(e); setMenu(null); go('Role Requirements', { skill: s.name }); }}>Roles using this skill</button>
                      <button onClick={e => { stop(e); setMenu(null); setQ(s.name); }}>Search this skill</button>
                    </span>}</span>
                </li>)}
              </ul>
            </div></div>
          </section>; })
      : <section className="lib-card sg-clickable" {...cp(q ? () => setQ('') : () => setAdd(true),
            q ? 'Clear the search and see all skills' : 'Add a skill')}>
          <EmptyBox p="lib" title={q ? `No skills match “${q}”` : 'No skills found'}
          hint={q ? 'It may not be in the library yet. Tap to clear the search, or use Add Skill above.'
            : 'Add the skills that matter for your roles.'} /></section>}
    {detail && <Modal title={detail.name} onClose={() => setDetail(null)}>
      <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 8 }}>
        <SkillBadge p="lib" name={detail.name} />
        <div><p className="lib-skillname">{detail.name}</p>
          <p className="lib-skillsub">{detail.name} ({detail.category || 'Other'})</p></div></div>
      <div className="lib-detailrow"><span>Category</span><span>{detail.category || 'Other'}</span></div>
      <div className="lib-detailrow"><span>Also called</span>
        <span>{detail.aliases?.length ? (Array.isArray(detail.aliases) ? detail.aliases.join(', ') : detail.aliases) : '—'}</span></div>
      {detail.description && <div className="lib-detailrow"><span>What it means</span><span>{detail.description}</span></div>}
      <div className="mgf-actions">
        <Btn variant="secondary" onClick={() => { const n = detail.name; setDetail(null); go('Role Requirements', { skill: n }); }}>
          Roles using this skill</Btn>
        <Btn variant="secondary" onClick={() => { setEditSkill(detail); setDetail(null); }}>Edit skill</Btn>
        <Btn onClick={() => setDetail(null)}>Done</Btn></div>
    </Modal>}
    {add && <SimpleForm title="Add a skill" close={() => setAdd(false)}
      fields={[['name', 'Skill name *'], ['category', 'Category'],
        ['aliases', 'Also called (comma-separated, helps spot it on resumes)'],
        ['description', 'What it means (plain words)', 'textarea']]}
      submit={async (f: Any) => { await post('/skills', { name: f.name, category: f.category || 'General',
          description: f.description || '',
          aliases: (f.aliases || '').split(',').map((a: string) => a.trim()).filter(Boolean) });
        toast('Skill added'); skills.reload(); cats.reload(); }} />}
    {editSkill && <SimpleForm title={`Edit ${editSkill.name}`} close={() => setEditSkill(null)}
      initial={{ name: editSkill.name, category: editSkill.category || '',
        aliases: (Array.isArray(editSkill.aliases) ? editSkill.aliases : []).join(', '),
        description: editSkill.description || '' }}
      fields={[['name', 'Skill name *'], ['category', 'Category'],
        ['aliases', 'Also called (comma-separated)'],
        ['description', 'What it means (plain words)', 'textarea']]}
      submit={async (f: Any) => { await patch(`/skills/${editSkill.id}`, { name: f.name,
          category: f.category || 'General', description: f.description || '',
          aliases: (f.aliases || '').split(',').map((a: string) => a.trim()).filter(Boolean) });
        toast('Skill updated'); skills.reload(); cats.reload(); }} />}
    {addCat && <SimpleForm title="Add a category" close={() => setAddCat(false)} fields={[['name', 'Category name *']]}
      submit={async (f: Any) => { await post('/skill-categories', f); toast('Category added'); cats.reload(); }} />}
  </div>;
}

/* Role Requirements */
const tplIcon = (name: string) => {
  const s = name.toLowerCase();
  if (s.includes('data engineer') || s.includes('database')) return I.db;
  if (s.includes('ai') || s.includes('ml') || s.includes('llm')) return I.cpu;
  if (s.includes('front')) return I.code;
  if (s.includes('back')) return I.layers;
  if (s.includes('analyst') || s.includes('data')) return I.chart;
  return I.brief;
};
export function Roles({ user, go, params }: Any) {
  const canEditRoles = ['super_admin','org_admin','hr_manager'].includes(user?.role);
  const roles = useFetch(() => get('/job-roles'));
  const templates = useFetch(() => get('/role-templates').catch(() => []));
  const skills = useFetch(() => get('/skills').catch(() => []));
  const emps = useFetch(() => get('/employees').catch(() => []));
  const [add, setAdd] = useState(false); const [edit, setEdit] = useState<Any>(null);
  const [versions, setVersions] = useState<Any>(null); const [q, setQ] = useState('');
  const [refresh, setRefresh] = useState(0); const [preview, setPreview] = useState<Any>(null);
  const [busyKey, setBusyKey] = useState('');
  useEscape(() => { setPreview(null); setVersions(null); }, !!(preview || versions));
  const roleRows = asList(roles.data);
  /* Must-Have Skills: mandatory competencies across all roles (per-role competencies endpoint). */
  const mustHave = useFetch(async () => {
    if (!roleRows.length) return 0;
    const all = await Promise.all(roleRows.map((r: Any) =>
      get(`/job-roles/${r.id}/competencies`)));
    return all.flatMap((c: Any) => asList(c)).filter((c: Any) => c.mandatory).length;
  }, [roles.data, refresh]);
  const totalMapped = roleRows.reduce((a: number, r: Any) => a + (r.competency_count ?? 0), 0);
  const inUse = new Set(asList(emps.data).map((e: Any) => e.job_role_id)
    .filter((id: Any) => id != null && roleRows.some((r: Any) => r.id === id))).size;
  const shown = roleRows.filter((r: Any) => !q || `${r.name} ${r.description || ''}`.toLowerCase().includes(q.toLowerCase()));
  const bump = () => { roles.reload(); setRefresh(x => x + 1); };
  const useTemplate = async (t: Any) => {
    if (busyKey) return; setBusyKey('tpl:' + t.key);
    try {
      const r = await post(`/role-templates/${t.key}/apply`);
      toast(r?.note === 'already exists' ? `“${t.name}” is already in your roles` : `“${t.name}” added to your roles`);
      bump(); setPreview(null); setQ(t.name); scrollFlash('rol-role-' + slug(t.name), 900);
    } catch (e) { errToast(e); } finally { setBusyKey(''); } };
  /* Deep links: role searches + flashes that role; skill/section land on Your Roles / templates. */
  useEffect(() => {
    if (!params || roles.loading) return;
    if (params.role) { setQ(params.role); scrollFlash('rol-role-' + slug(params.role), 650); }
    else if (params.skill) { setQ(''); scrollFlash('rol-yours', 600); }
    else if (params.q) { setQ(params.q); scrollFlash('rol-yours', 550); }
    else if (params.section) { setQ(''); scrollFlash('rol-' + params.section, 500); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, roles.loading]);
  return <div className="rol-page">
    <Hero p="rol" plain="Role" grad="Requirements" art={<RolesArt />}
      sub="What each role needs: the skills, the level expected, and which ones are must-haves. People are checked against these." />
    <div className="rol-stats">
      <Stat p="rol" tint={0} icon={I.layers} value={roles.loading ? null : roleRows.length} label="Total Roles"
        onClick={() => { setQ(''); scrollFlash('rol-yours', 80); }} destLabel="See your roles below" />
      <Stat p="rol" tint={1} icon={I.people} value={roles.loading ? null : totalMapped}
        label="Total Skills Mapped" sub="across all roles" delay={0.07}
        onClick={() => go('Skills Library', { section: 'list' })} destLabel="Go to the Skills Library" />
      <Stat p="rol" tint={2} icon={I.check} value={mustHave.loading ? null : (mustHave.data ?? 0)}
        label="Must-Have Skills" sub={mustHave.error ? 'could not load' : 'marked must-have in roles'} delay={0.14}
        onClick={() => { setQ(''); scrollFlash('rol-yours', 80); }} destLabel="See roles with must-have skills below" />
      <Stat p="rol" tint={3} icon={I.chart} value={emps.loading || roles.loading ? null : inUse}
        label="In Use" sub="roles assigned to people" delay={0.21}
        onClick={() => go('People', { people: 'all' })} destLabel="Go to People assigned to roles" />
    </div>
    <section className="rol-card" id="rol-templates" style={{ animationDelay: '.12s' }}>
      <div className="rol-cardhead">
        <span className="rol-headicon">{I.brief}</span>
        <div><h2>Start from a Ready-Made Role</h2>
          <p>Choose a role template to get started quickly. You can customize it later.</p></div>
      </div>
      {templates.loading ? <Loading /> : asList(templates.data).length
        ? <ul className="rol-tplgrid" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {asList(templates.data).map((t: Any, i: number) => <li key={t.key}
              className={`rol-tpl rol-tpl${i % 5} sg-clickable`} style={{ animationDelay: `${Math.min(i, 8) * 0.06}s` }}
              {...cp(() => setPreview(t), `Preview the ${t.name} role template`)}>
              <span className="rol-tplicon">{tplIcon(t.name)}</span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <p className="rol-tplname">{t.name}</p>
                <p className="rol-tpldesc">{t.description}</p>
                <p className="rol-tplcount">{I.layers}{t.competencies?.length || 0} skills included</p>
              </div>
              <button className="rol-pillbtn" disabled={!!busyKey} onClick={e => { stop(e); useTemplate(t); }}>
                {busyKey === 'tpl:' + t.key ? 'Adding…' : <>Use This Role {I.arrow}</>}</button>
            </li>)}
          </ul>
        : <div className="sg-clickable" {...cp(() => setAdd(true), 'Create a role')}>
            <EmptyBox p="rol" title="No ready-made roles available" /></div>}
    </section>
    <section className="rol-card" id="rol-yours" style={{ animationDelay: '.2s' }}>
      <div className="rol-cardhead">
        <span className="rol-headicon">{I.people}</span>
        <div><h2>Your Roles</h2><p>Roles you've created and customized for your organization.</p></div>
        <span className="rol-sp" />
        <div className="rol-searchwrap">{I.search}
          <input className="rol-search" placeholder="Search roles…" aria-label="Search roles"
            value={q} onChange={e => setQ(e.target.value)} /></div>
        {canEditRoles && <button className="rol-btn" onClick={() => setAdd(true)}>{I.plus} Create Role</button>}
      </div>
      <ErrorBox error={roles.error} retry={roles.reload} />
      {roles.loading ? <Loading /> : shown.length
        ? <ul className="rol-rows" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {shown.map((r: Any, i: number) => <li key={r.id} id={`rol-role-${slug(r.name)}`}
              className="rol-row sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
              {...cp(() => go('People', { role: r.name }), `Go to People in the ${r.name} role`)}>
              <span className="rol-ava">{initials(r.name)}</span>
              <div style={{ minWidth: 0 }}>
                <p className="rol-rowname">{r.name}<span className="rol-chip rol-chip-ver">version {r.version ?? 1}</span></p>
                <p className="rol-rowmeta">{[r.description, `${r.competency_count ?? 0} required skills`].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="rol-rowactions">
                <button className="rol-pillbtn" onClick={e => { stop(e); setEdit(r); }}>Edit requirements</button>
                <button className="rol-btn2" disabled={!!busyKey} onClick={async e => { stop(e);
                  if (busyKey) return; setBusyKey('clone:' + r.id);
                  try { await post(`/job-roles/${r.id}/clone`); toast('Role copied'); bump(); }
                  catch (err) { errToast(err); } finally { setBusyKey(''); } }}>
                  {busyKey === 'clone:' + r.id ? 'Copying…' : 'Copy'}</button>
                <button className="rol-ghostbtn" onClick={async e => { stop(e); try {
                  setVersions({ role: r, rows: asList(await get(`/job-roles/${r.id}/versions`)) });
                } catch (err) { errToast(err); } }}>History</button>
              </div>
            </li>)}
          </ul>
        : <div className="sg-clickable" {...cp(roleRows.length
              ? () => { setQ(''); scrollFlash('rol-yours', 80); }
              : () => scrollFlash('rol-templates', 80),
            roleRows.length ? 'Clear the search and see all roles' : 'See ready-made roles above')}>
            <EmptyBox p="rol" title={roleRows.length ? 'No roles match your search' : 'No roles yet'}
            hint={roleRows.length ? 'Try a different search.' : 'Use a ready-made role above, or create your own.'} /></div>}
    </section>
    {add && <SimpleForm title="Create a role" close={() => setAdd(false)}
      fields={[['name', 'Role name *'], ['description', 'What this role does', 'textarea']]}
      submit={async (f: Any) => { await post('/job-roles', f); toast('Role created — now add its required skills'); bump(); }} />}
    {edit && <EditCompetencies role={edit} skills={asList(skills.data)} go={go} close={() => setEdit(null)}
      done={() => { setEdit(null); bump(); }} />}
    {versions && <Modal title={`History — ${versions.role.name}`} onClose={() => setVersions(null)}>
      {versions.rows.length ? <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {versions.rows.map((v: Any, i: number) => <li key={i} className="rol-histrow">
          <span><b style={{ color: 'var(--sg-text)' }}>Version {v.version ?? i + 1}</b>
            {v.note ? <span> — {v.note}</span> : ''}
            {v.competencies?.length ? <span> · {v.competencies.length} required skills</span> : ''}</span>
          <span style={{ color: 'var(--sg-faint)', flexShrink: 0 }}>
            {v.created_at ? new Date(v.created_at).toLocaleString() : ''}</span></li>)}</ul>
      : <EmptyBox p="rol" title="No earlier versions" />}</Modal>}
    {preview && <Modal title={preview.name} onClose={() => setPreview(null)}>
      <p className="text-sm text-slate-600 mb-3">{preview.description}</p>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {(preview.competencies || []).map((c: Any, i: number) => <li key={i}
          className="rol-histrow sg-clickable"
          {...cp(() => { const n = c.skill_name; setPreview(null); go('Skills Library', { skill: n }); },
            `Go to ${c.skill_name} in the Skills Library`)}>
          <span><b style={{ color: 'var(--sg-text)' }}>{c.skill_name}</b>
            {c.mandatory ? <span className="rol-chip rol-chip-ver" style={{ marginLeft: 8 }}>must-have</span> : ''}</span>
          <span style={{ color: 'var(--sg-faint)', flexShrink: 0 }}>{LEVELS[c.required_level] || c.required_level}</span></li>)}
      </ul>
      <div className="rol-actions">
        <Btn variant="secondary" onClick={() => setPreview(null)}>Close</Btn>
        <Btn disabled={!!busyKey} onClick={() => useTemplate(preview)}>{busyKey ? 'Adding…' : 'Use This Role'}</Btn></div>
    </Modal>}
  </div>;
}

function EditCompetencies({ role, skills, close, done, go }: Any) {
  useEscape(close);
  const [busy, setBusy] = useState(false);
  const cur = useFetch(() => get(`/job-roles/${role.id}/competencies`));
  const [rows, setRows] = useState<Any[] | null>(null);
  const data = rows ?? asList(cur.data).map((c: Any) => ({ skill_id: c.skill_id, skill_name: c.skill_name, required_level: c.required_level ?? 3, weight: c.weight ?? 1, mandatory: !!c.mandatory, min_level: c.min_level ?? 1 }));
  const set = (i: number, p: Any) => setRows(data.map((r, j) => j === i ? { ...r, ...p } : r));
  return <Modal title={`What “${role.name}” needs`} wide onClose={close}>
    {cur.loading ? <Loading /> : <div className="space-y-3">
      <p className="text-sm text-slate-600">Add each required skill, the level expected, and tick <b>must-have</b> for skills nobody can do the job without.</p>
      {data.map((r, i) => <div key={i} className="rol-erow">
        <Field label="Skill"><Select value={r.skill_id || ''} onChange={(e: Any) => { const s = skills.find((x: Any) => x.id === Number(e.target.value));
          set(i, { skill_id: Number(e.target.value), skill_name: s?.name }); }}>
          <option value="">{r.skill_name ? `${r.skill_name} (not in library yet)` : 'Choose…'}</option>
          {skills.map((s: Any) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Level needed"><Select value={r.required_level} onChange={(e: Any) => set(i, { required_level: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field>
        <Field label="Minimum acceptable"><Select value={r.min_level} onChange={(e: Any) => set(i, { min_level: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field>
        <Field label="Importance (1–5)"><Input type="number" min="1" max="5" value={r.weight} onChange={(e: Any) => set(i, { weight: Number(e.target.value) })} /></Field>
        <label className="rol-check"><input type="checkbox" checked={r.mandatory}
          onChange={e => set(i, { mandatory: e.target.checked })} /> Must-have</label>
        <span style={{ display: 'flex', gap: 4 }}>
          {r.skill_name && go && <Btn variant="ghost" onClick={() => go('Skills Library', { skill: r.skill_name })}>View skill ↗</Btn>}
          <Btn variant="ghost" onClick={() => setRows(data.filter((_, j) => j !== i))}>Remove</Btn></span></div>)}
      <Btn variant="secondary" onClick={() => setRows([...data, { skill_id: '', required_level: 3, weight: 1, mandatory: false, min_level: 1 }])}>+ Add required skill</Btn>
      <div className="rol-actions"><Btn variant="secondary" onClick={close}>Cancel</Btn>
        <Btn disabled={busy} onClick={async () => {
          const rows = data.filter(r => r.skill_id || r.skill_name);
          if (rows.length !== data.length) { toast('Choose a skill for every row, or remove the blank row', 'err'); return; }
          const names = rows.map(r => String(r.skill_name).toLowerCase());
          if (new Set(names).size !== names.length) { toast('Each skill can only be listed once for a role', 'err'); return; }
          for (const r of rows) {
            if (!(r.weight >= 1 && r.weight <= 5)) { toast(`Importance for ${r.skill_name} must be 1–5`, 'err'); return; }
            if (r.min_level > r.required_level) { toast(`Minimum acceptable for ${r.skill_name} cannot be above the level needed`, 'err'); return; }
          }
          setBusy(true);
          try { await put(`/job-roles/${role.id}/competencies`, { competencies: rows });
            toast('Role requirements saved'); done(); }
          catch (e) { errToast(e); } finally { setBusy(false); } }}>
          {busy ? 'Saving…' : 'Save requirements'}</Btn></div>
    </div>}</Modal>;
}
