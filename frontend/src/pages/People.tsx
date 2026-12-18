import { useEffect, useRef, useState } from 'react';
import { get, post, patch, del, download, toast, errToast, type Any } from '../api';
import { Btn, Input, Select, Field, Modal, Badge, useFetch, asList, LEVELS, lvl, fmtDate, clickProps, stop, scrollFlash } from '../ui';
import './people.css';

const ic = (d: Any, s = 22) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  people: ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>, 27),
  check: ic(<path d="m4.5 12.5 5 5 10-11" />, 27),
  checkSm: ic(<path d="m4.5 12.5 5 5 10-11" />, 14),
  target: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 27),
  hour: ic(<><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></>, 25),
  hourSm: ic(<><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></>, 14),
  download: ic(<><path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M4 20h16" /></>, 17),
  upload: ic(<><path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M4 20h16" /></>, 17),
  plus: ic(<path d="M12 5v14M5 12h14" />, 17),
  search: ic(<><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></>, 18),
  person: ic(<><circle cx="12" cy="8" r="3.6" /><path d="M5 20c1.4-3.4 4-4.8 7-4.8s5.6 1.4 7 4.8" /></>, 18),
  brief: ic(<><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M9 7.5V6a3 3 0 0 1 3-3 3 3 0 0 1 3 3v1.5M3 13h18" /></>, 18),
  pulse: ic(<path d="M3 12h4l2.5-6 4 12L16 12h5" />, 18),
  chev: ic(<path d="m6 9 6 6 6-6" />, 16),
  code: ic(<path d="m8 7-5 5 5 5M16 7l5 5-5 5" />, 15),
  cube: ic(<><path d="m12 3 8.5 4.7v8.6L12 21l-8.5-4.7V7.7Z" /><path d="m3.5 7.7 8.5 4.7 8.5-4.7M12 12.4V21" /></>, 15),
  db: ic(<><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" /></>, 15),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></>, 15),
  trend: ic(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>, 14),
  dots: ic(<><circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none" /></>, 18),
  eye: ic(<><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>, 16),
  refresh: ic(<><path d="M20 12a8 8 0 1 1-2.3-5.6M20 3v4h-4" /></>, 16),
  archive: ic(<><rect x="3" y="4" width="18" height="5" rx="1.5" /><path d="M5 9v10a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V9M10 13.5h4" /></>, 16),
  back: ic(<path d="M19 12H5m0 0 6-6m-6 6 6 6" />, 16),
  bot: ic(<><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 8V4M8.5 13.5h.01M15.5 13.5h.01M9 16.5h6" /><circle cx="12" cy="4" r="1" fill="currentColor" /></>, 20),
  play: ic(<path d="m7 4.5 13 7.5-13 7.5Z" />, 15),
  spark: ic(<path d="M12 3l1.8 5.7L19.5 10l-5.7 1.8L12 17.5l-1.8-5.7L4.5 10l5.7-1.3Z" />, 20),
  file: ic(<><path d="M6 2.5h8L19 7.5V21a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 21Z" /><path d="M14 2.5v5h5" /></>, 20),
  gap: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 20),
  plan: ic(<><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5Z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></>, 20),
  award: ic(<><circle cx="12" cy="9" r="6" /><path d="m8.5 14-2 7 5.5-3 5.5 3-2-7" /></>, 20),
  x: ic(<path d="m6 6 12 12M18 6 6 18" />, 14),
  help: ic(<><circle cx="12" cy="12" r="9" /><path d="M9.5 9.3A2.6 2.6 0 1 1 12 12.6V14M12 17.5h.01" /></>, 15),
};
const AVA_GRADS = ['linear-gradient(135deg,#8b5cf6,#d946ef)', 'linear-gradient(135deg,#0ea5e9,#6366f1)',
  'linear-gradient(135deg,#14b8a6,#22c55e)', 'linear-gradient(135deg,#f59e0b,#ef4444)',
  'linear-gradient(135deg,#6366f1,#8b5cf6)', 'linear-gradient(135deg,#ec4899,#f43f5e)'];
const hash = (s: string) => [...(s || '')].reduce((a, c) => a + c.charCodeAt(0), 0);
const initials = (n: string) => (n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const avaBg = (n: string) => AVA_GRADS[hash(n) % AVA_GRADS.length];
/* clickProps, but keyboard activation only when the card itself is focused
   (Enter/Space on inner buttons/selects must not also trigger the card). */
const cp = (fn: () => void, label: string) => { const pr = clickProps(fn, label);
  return { ...pr, onKeyDown: (e: Any) => { if (e.target === e.currentTarget) pr.onKeyDown(e); } }; };
const HR_ROLES = ['super_admin', 'org_admin', 'hr_manager'];
function useEscape(close: () => void) {
  useEffect(() => { const h = (e: Any) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h); }, [close]);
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

/* Backend traffic_light: ready / small_gaps / needs_training / unknown.
   "unknown" = not enough information yet — never worded as lacking. */
function readiness(e: Any) {
  const light = String(e.traffic_light || '').toLowerCase();
  const score = e.alignment_score != null ? Math.round(e.alignment_score) : null;
  if (light === 'ready' || light.includes('green')) return { key: 'ready', label: 'Ready for role', tone: 'green', score };
  if (light === 'small_gaps' || light.includes('amber') || light.includes('yellow')) return { key: 'small_gaps', label: 'Small gaps', tone: 'amber', score };
  if (light === 'needs_training' || light.includes('red')) return { key: 'needs_training', label: 'Needs training', tone: 'red', score };
  if (light === 'unknown') return { key: 'unknown', label: 'Not enough information yet', tone: 'grey', score };
  if (score == null) return { key: 'unknown', label: 'Not enough information yet', tone: 'grey', score };
  if (score >= 80) return { key: 'ready', label: 'Ready for role', tone: 'green', score };
  if (score >= 55) return { key: 'small_gaps', label: 'Small gaps', tone: 'amber', score };
  return { key: 'needs_training', label: 'Needs training', tone: 'red', score };
}
const DEPT_STYLES: [RegExp, Any, string, string][] = [
  [/eng|develop|software|tech/i, I.code, 'var(--tint-purple-bg)', 'var(--tint-purple-fg)'],
  [/product|design|ux/i, I.cube, 'var(--tint-blue-bg)', 'var(--tint-blue-fg)'],
  [/data|analytics|ml|ai\b/i, I.db, 'var(--tint-teal-bg)', 'var(--tint-teal-fg)'],
  [/hr|people|human/i, I.people, 'var(--tint-pink-bg)', 'var(--tint-pink-fg)'],
  [/sales|market|growth/i, I.trend, 'var(--tint-amber-bg)', 'var(--tint-amber-fg)'],
  [/financ|account/i, I.layers, 'var(--tint-green-bg)', 'var(--tint-green-fg)'],
];
const DEPT_FALLBACK: [string, string][] = [['var(--tint-purple-bg)', 'var(--tint-purple-fg)'], ['var(--tint-blue-bg)', 'var(--tint-blue-fg)'], ['var(--tint-teal-bg)', 'var(--tint-teal-fg)'], ['var(--tint-amber-bg)', 'var(--tint-amber-fg)'], ['var(--tint-pink-bg)', 'var(--tint-pink-fg)']];
function deptStyle(dept: string) {
  const hit = DEPT_STYLES.find(([re]) => re.test(dept || ''));
  if (hit) return { icon: hit[1], bg: hit[2], fg: hit[3] };
  const [bg, fg] = DEPT_FALLBACK[hash(dept) % DEPT_FALLBACK.length];
  return { icon: I.layers, bg, fg };
}

function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setM(true)); return () => cancelAnimationFrame(id); }, []);
  return m;
}
function Ring({ pct, colour, size = 76 }: Any) {
  const r = (size - 12) / 2, c = 2 * Math.PI * r;
  const shown = useCountUp(Math.round(pct));
  const mounted = useMounted();
  return <span className="ppl-ring" style={{ width: size, height: size }}>
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle className="ppl-track" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="8" />
      <circle className="ppl-val" cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth="8" stroke={colour}
        strokeDasharray={c} strokeDashoffset={mounted ? c * (1 - Math.max(0, Math.min(100, pct)) / 100) : c} /></svg>
    <b>{shown}%</b></span>;
}

/* Hero art: glass profile card + chart card over lavender waves (reference) */
function HeroArt() {
  return <svg className="ppl-art" viewBox="0 0 470 150" aria-hidden>
    <defs>
      <linearGradient id="pplCard" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ddd6fe" /><stop offset="1" stopColor="#f5d0fe" /></linearGradient>
      <linearGradient id="pplCard2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#e0e7ff" /><stop offset="1" stopColor="#c7d2fe" /></linearGradient>
      <linearGradient id="pplWave" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#c4b5fd" stopOpacity=".0" /><stop offset="1" stopColor="#a78bfa" stopOpacity=".55" /></linearGradient>
    </defs>
    <path d="M40 118 C150 70 260 150 470 84 L470 150 L40 150Z" fill="url(#pplWave)" opacity=".5" />
    <path d="M90 132 C200 92 320 158 470 110 L470 150 L90 150Z" fill="#c084fc" opacity=".22" />
    <g transform="rotate(-5 300 78)">
      <rect x="212" y="26" width="176" height="104" rx="18" fill="url(#pplCard)" opacity=".92" />
      <rect x="212" y="26" width="176" height="104" rx="18" fill="none" stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
      <circle cx="256" cy="66" r="17" fill="#8b5cf6" opacity=".85" />
      <path d="M232 104c4-15 13-21 24-21s20 6 24 21Z" fill="#8b5cf6" opacity=".85" />
      <rect x="290" y="52" width="76" height="11" rx="5.5" fill="#7c3aed" opacity=".55" />
      <rect x="290" y="72" width="54" height="9" rx="4.5" fill="#7c3aed" opacity=".35" />
      <rect x="290" y="90" width="64" height="9" rx="4.5" fill="#7c3aed" opacity=".25" />
    </g>
    <g transform="rotate(6 418 62)">
      <rect x="382" y="28" width="74" height="68" rx="14" fill="url(#pplCard2)" />
      <rect x="382" y="28" width="74" height="68" rx="14" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="2" />
      <rect x="396" y="62" width="9" height="20" rx="3" fill="#6366f1" opacity=".75" />
      <rect x="411" y="50" width="9" height="32" rx="3" fill="#8b5cf6" opacity=".85" />
      <rect x="426" y="40" width="9" height="42" rx="3" fill="#a855f7" />
    </g>
    <circle cx="196" cy="34" r="4" fill="#c084fc" /><circle cx="452" cy="118" r="5" fill="#a78bfa" opacity=".7" />
    <path d="M176 62l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#d946ef" opacity=".65" />
  </svg>;
}

/* Shared card predicates: the SAME function counts a stat card and filters
   the table below it, so the number and the rows always agree.
   Need Training = everyone not yet ready (small gaps, needs training, and
   not-enough-information-yet) — matches the reference count of 4. */
const isReady = (e: Any) => readiness(e).key === 'ready';
const needsTraining = (e: Any) => !isReady(e);
const hasPending = (e: Any) => (e.pending_reviews || 0) > 0;
const CARD_FILTERS: Any = {
  all: { label: 'everyone', test: (_e: Any) => true },
  ready: { label: 'Ready for role', test: isReady },
  training: { label: 'Need Training — everyone not yet ready (incl. not enough information yet)', test: needsTraining },
  pending: { label: 'Pending Review', test: hasPending },
  needs: { label: 'Need more information (some required skills are still unknown)', test: (_e: Any) => true },
  unknown: { label: 'Not enough information yet', test: (e: Any) => readiness(e).key === 'unknown' },
  small_gaps: { label: 'Small gaps', test: (e: Any) => readiness(e).key === 'small_gaps' },
  needs_training: { label: 'Needs training', test: (e: Any) => readiness(e).key === 'needs_training' },
};

export default function People({ user, openId, clearOpen, go, params }: Any) {
  const nav = go || (() => {});
  const [q, setQ] = useState(''); const [dept, setDept] = useState(''); const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [sel, setSel] = useState<number | null>(openId || null);
  const [detailSection, setDetailSection] = useState('');
  const [peopleFilter, setPeopleFilter] = useState(''); // stat-card / deep-link filter key
  const [skillCtx, setSkillCtx] = useState(''); // skill named by a Skill Gaps deep link
  const [showAdd, setShowAdd] = useState(false); const [showImport, setShowImport] = useState(false);
  const [menuId, setMenuId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (openId) { setSel(openId); clearOpen?.(); } }, [openId]); // eslint-disable-line
  const applyPeopleFilter = (f: string, scroll = true) => {
    /* A card click replaces ALL filter state — no stale search/dept/role
       leaking in and hiding the very people the card counted. */
    setQ(''); setDept(''); setRole(''); setSkillCtx('');
    if (['ready', 'training', 'pending', 'needs', 'unknown', 'small_gaps', 'needs_training'].includes(f)) {
      setStatus(''); setPeopleFilter(f);
    } else { setStatus(''); setPeopleFilter(''); }
    if (scroll) scrollFlash('ppl-table', 80);
  };
  useEffect(() => { // deep-link params from other pages' cards
    if (!params || !Object.keys(params).length) return;
    if (params.empId) { setSel(params.empId); setDetailSection(params.section || ''); return; }
    setSel(null); setDetailSection('');
    /* Deep-link params replace filter state wholesale, never merge. */
    if (params.people) applyPeopleFilter(params.people, false);
    else { setStatus(''); setPeopleFilter(''); }
    setDept(params.dept || ''); setRole(params.role || ''); setQ(params.q || '');
    setSkillCtx(params.skill || '');
    if (params.section) scrollFlash('ppl-' + params.section, 450);
    else if (params.people || params.dept || params.role || params.q) scrollFlash('ppl-table', 450);
  }, [params]); // eslint-disable-line
  useEffect(() => {
    if (menuId == null) return;
    const close = (ev: Any) => { if (!menuRef.current?.contains(ev.target)) setMenuId(null); };
    const esc = (ev: Any) => { if (ev.key === 'Escape') setMenuId(null); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [menuId]);
  const archived = status === 'archived';
  const qs = new URLSearchParams({ ...(q && { q }), ...(dept && { department: dept }), ...(archived && { status: 'archived' }) }).toString();
  const list = useFetch(() => get(`/employees${qs ? '?' + qs : ''}`), [qs]);
  const all = useFetch(() => get('/employees'));
  const roles = useFetch(() => get('/job-roles'));
  const everyone = asList(all.data);
  const depts = [...new Set(everyone.map((e: Any) => e.department).filter(Boolean))].sort();
  const roleNames = [...new Set([...asList(roles.data).map((r: Any) => r.name),
    ...everyone.map((e: Any) => e.job_role_name).filter(Boolean)])].sort();
  const needsQ = useFetch(() => peopleFilter === 'needs'
    ? get('/dashboard/overview').then((d: Any) => (d.needs_assessment || []).map((x: Any) => x.id))
    : Promise.resolve(null), [peopleFilter]);
  let emps = asList(list.data);
  if (role) emps = emps.filter((e: Any) => e.job_role_name === role);
  if (status && !archived) emps = emps.filter((e: Any) => readiness(e).key === status);
  if (peopleFilter === 'needs' && Array.isArray(needsQ.data))
    emps = emps.filter((e: Any) => needsQ.data.includes(e.id));
  else if (peopleFilter && peopleFilter !== 'needs' && CARD_FILTERS[peopleFilter])
    emps = emps.filter(CARD_FILTERS[peopleFilter].test);
  const total = everyone.length;
  const readyCount = everyone.filter(CARD_FILTERS.ready.test).length;
  const needCount = everyone.filter(CARD_FILTERS.training.test).length;
  const pendingPeople = everyone.filter(CARD_FILTERS.pending.test).length;
  const pendingTotal = everyone.reduce((a: number, e: Any) => a + (e.pending_reviews || 0), 0);
  const readyPct = total ? (readyCount / total) * 100 : 0;
  const needPct = total ? (needCount / total) * 100 : 0;
  const cTotal = useCountUp(total), cReady = useCountUp(readyCount),
    cNeed = useCountUp(needCount), cPending = useCountUp(pendingTotal);
  const isHR = HR_ROLES.includes(user?.role);
  const canReview = isHR || user?.role === 'department_manager';
  const mounted = useMounted();
  const reloadAll = () => { list.reload(); all.reload(); };
  if (sel) return <EmployeeDetail id={sel} user={user} go={nav} section={detailSection} back={() => { setSel(null); setDetailSection(''); reloadAll(); }} roles={asList(roles.data)} />;
  const stats: Any[] = [
    { icon: I.people, chip: 'blue', tint: 'blue', num: cTotal, label: 'Total People', filter: 'all', extra:
      <svg className="ppl-silhouette" width="118" height="76" viewBox="0 0 118 76" aria-hidden fill="#93c5fd">
        <circle cx="40" cy="27" r="16" opacity=".55" /><path d="M8 76c3-21 17-30 32-30s29 9 32 30Z" opacity=".55" />
        <circle cx="82" cy="21" r="13" opacity=".4" /><path d="M56 76c2-17 13-25 26-25s24 8 26 25Z" opacity=".4" /></svg> },
    { icon: I.check, chip: 'green', tint: 'green', num: cReady, label: 'Ready for Role', filter: 'ready',
      extra: <Ring pct={readyPct} colour="#22c55e" /> },
    { icon: I.target, chip: 'red', tint: 'red', num: cNeed, label: 'Need Training', filter: 'training',
      extra: <Ring pct={needPct} colour="#ef4444" /> },
    { icon: I.hour, chip: 'amber', tint: 'amber', num: cPending, label: 'Pending Review', filter: 'pending', sub: `skills · ${pendingPeople} ${pendingPeople === 1 ? 'person' : 'people'}` },
  ];
  return <div className="ppl">
    <div className="ppl-hero"><HeroArt />
      <h1>People</h1>
      <p>Everyone in your organisation and how ready they are for their role.</p></div>
    <div className="ppl-grid4">
      {stats.map((s, i) => <div key={s.label} className={`ppl-card ppl-stat ppl-tint-${s.tint} sg-clickable`}
        style={{ animationDelay: `${0.05 + i * 0.08}s` }}
        {...cp(() => applyPeopleFilter(s.filter), `Show ${s.label.toLowerCase()} in the table`)}>
        <span className={`ppl-chip ppl-chip-${s.chip}`} style={{ animationDelay: `${i * 0.08}s` }}>{s.icon}</span>
        <div><div className="ppl-statnum">{s.num}</div><div className="ppl-statlabel">{s.label}</div>{s.sub && <div className="ppl-statsub">{s.sub}</div>}</div>
        {s.extra}</div>)}
    </div>
    {isHR && <div className="ppl-actions">
      <button className="ppl-btn" onClick={async () => { try { await download('/employees/export.csv', 'people.csv'); toast('Download started'); } catch (e) { errToast(e); } }}>
        {I.download} Export Spreadsheet</button>
      <button className="ppl-btn" onClick={() => setShowImport(true)}>{I.upload} Import Spreadsheet</button>
      <button className="ppl-btn ppl-btn-primary" onClick={() => setShowAdd(true)}>{I.plus} Add Person</button>
    </div>}
    <div className="ppl-filters">
      <div className="ppl-field">{I.search}
        <input placeholder="Search by name or email…" value={q} onChange={e => setQ(e.target.value)} aria-label="Search people" /></div>
      <div className="ppl-field">{I.person}
        <select value={dept} onChange={e => setDept(e.target.value)} aria-label="Filter by department">
          <option value="">All Departments</option>{depts.map(d => <option key={d} value={d}>{d}</option>)}</select>
        <span className="ppl-chev" style={{ position: 'absolute', display: 'flex' }}>{I.chev}</span></div>
      <div className="ppl-field">{I.brief}
        <select value={role} onChange={e => setRole(e.target.value)} aria-label="Filter by role">
          <option value="">All Roles</option>{roleNames.map(r => <option key={r} value={r}>{r}</option>)}</select>
        <span className="ppl-chev" style={{ position: 'absolute', display: 'flex' }}>{I.chev}</span></div>
      <div className="ppl-field">{I.pulse}
        <select value={status} onChange={e => { setStatus(e.target.value); setPeopleFilter(''); }} aria-label="Filter by status">
          <option value="">All Statuses</option>
          <option value="ready">Ready for role</option>
          <option value="small_gaps">Small gaps</option>
          <option value="needs_training">Needs training</option>
          <option value="unknown">Not enough information yet</option>
          <option value="archived">Archived</option></select>
        <span className="ppl-chev" style={{ position: 'absolute', display: 'flex' }}>{I.chev}</span></div>
    </div>
    {skillCtx && <div className="ppl-activefilter" role="status">
      <span>From Skill Gaps for <b>{skillCtx}</b>{dept ? <> in <b>{dept}</b></> : role ? <> in the <b>{role}</b> role</> : ''} — showing {emps.length} {emps.length === 1 ? 'person' : 'people'} in that group. Open a person to see their {skillCtx} evidence.</span>
      <button onClick={() => applyPeopleFilter('all', false)}>Clear — show everyone ×</button></div>}
    {peopleFilter && <div className="ppl-activefilter" role="status">
      <span>{peopleFilter === 'needs' && !Array.isArray(needsQ.data) ? 'Loading…' :
        <>Showing <b>{emps.length} {emps.length === 1 ? 'person' : 'people'}</b> — {CARD_FILTERS[peopleFilter]?.label}</>}
        {peopleFilter === 'pending' && <> ({pendingTotal} skills waiting across {pendingPeople} {pendingPeople === 1 ? 'person' : 'people'})</>}</span>
      <button onClick={() => applyPeopleFilter('all', false)}>Clear — show everyone ×</button></div>}
    {list.error && <div className="ppl-error" role="alert"><span>{list.error}</span>
      <button onClick={list.reload}>Try again</button></div>}
    <div className="ppl-card ppl-tablecard" id="ppl-table" style={{ animationDelay: '.3s' }}>
      {list.loading ? <div className="ppl-loading" role="status"><span className="ppl-spin">◌</span>Loading people…</div>
      : emps.length ? <div className="ppl-tablewrap"><table className="ppl-table">
        <thead><tr><th>Person <span className="ppl-sort" aria-hidden>↕</span></th><th>Department</th><th>Role</th>
          <th>Readiness <span className="ppl-sort" title="Share of role requirements met with confirmed evidence">ⓘ</span></th>
          <th>To Review</th><th style={{ textAlign: 'right' }}>Actions</th></tr></thead>
        <tbody>{emps.map((e: Any, i: number) => { const r = readiness(e); const ds = deptStyle(e.department || '');
          return <tr key={e.id} className="ppl-rowlink" title={`Open ${e.full_name}`}
            onClick={() => { setDetailSection(''); setSel(e.id); }}
            style={{ animationDelay: `${Math.min(i, 12) * 0.06}s` }}>
          <td><div className="ppl-person">
            <span className="ppl-ava" style={{ background: avaBg(e.full_name || '') }} aria-hidden>{initials(e.full_name)}</span>
            <div><div className="ppl-pname">{e.full_name}</div>
              <div className="ppl-pemail">{e.email}{e.designation ? ` · ${e.designation}` : ''}</div></div></div></td>
          <td>{e.department ? <button className="ppl-dept ppl-cellbtn" style={{ background: ds.bg, color: ds.fg }}
              title={`Show only ${e.department}`} onClick={ev => { stop(ev); setQ(''); setRole(''); setStatus(''); setPeopleFilter(''); setDept(e.department); scrollFlash('ppl-table', 60); }}>
              {ds.icon}{e.department}</button>
            : <span className="ppl-dash">—</span>}</td>
          <td className="ppl-role">{e.job_role_name
            ? <button className="ppl-rolebtn" title={`See what ${e.job_role_name} requires`}
                onClick={ev => { stop(ev); nav('Role Requirements', { role: e.job_role_name }); }}>{e.job_role_name}</button>
            : 'No role set'}</td>
          <td><div className="ppl-readiness ppl-celllink" title="See skill gaps for this department"
            onClick={ev => { stop(ev); nav('Skill Gaps', e.department ? { dept: e.department } : {}); }}>
            <div className="ppl-rbarwrap"><div className="ppl-rpct">{r.score != null ? `${r.score}%` : '—'}</div>
              <div className="ppl-rbar" role="progressbar" aria-valuenow={r.score ?? undefined}
                aria-label={`${e.full_name} readiness ${r.score != null ? r.score + '%' : 'not known yet'}`}>
                <div className={`ppl-rfill ppl-fill-${r.tone}`} style={{ width: `${mounted ? (r.score ?? 0) : 0}%`, transitionDelay: `${0.15 + Math.min(i, 12) * 0.06}s` }} /></div></div>
            <button className={`ppl-status ppl-status-${r.tone} ppl-cellbtn`} title="See skill gaps for this department"
              onClick={ev => { stop(ev); nav('Skill Gaps', e.department ? { dept: e.department } : {}); }}>
              {r.tone === 'green' ? I.checkSm : r.tone === 'grey' ? I.help : I.trend}{r.label}</button>
          </div></td>
          <td>{e.pending_reviews ? <button className="ppl-wait ppl-cellbtn" title="Review these skills"
              onClick={ev => { stop(ev); setDetailSection('review'); setSel(e.id); }}>{I.hourSm}{e.pending_reviews} waiting</button>
            : <span className="ppl-dash">—</span>}</td>
          <td><div className="ppl-rowactions" ref={menuId === e.id ? menuRef : undefined}>
            <button className="ppl-btn ppl-btn-sm" onClick={ev => { stop(ev); setDetailSection(''); setSel(e.id); }}>Open</button>
            <button className="ppl-kebab" aria-label={`More actions for ${e.full_name}`} aria-haspopup="menu"
              aria-expanded={menuId === e.id} onClick={ev => { stop(ev); setMenuId(menuId === e.id ? null : e.id); }}>{I.dots}</button>
            {menuId === e.id && <div className="ppl-menu" role="menu" onClick={stop}>
              <button role="menuitem" onClick={() => { setMenuId(null); setDetailSection(''); setSel(e.id); }}>{I.eye} Open profile</button>
              {canReview && <button role="menuitem" onClick={async () => { setMenuId(null);
                try { await post(`/employees/${e.id}/gap-analysis`); toast(`Readiness re-checked for ${e.full_name}`); reloadAll(); }
                catch (err) { errToast(err); } }}>{I.refresh} Re-check readiness</button>}
              {isHR && !archived && <button role="menuitem" className="ppl-menu-danger" onClick={async () => { setMenuId(null);
                if (!confirm(`Archive ${e.full_name}? They will be hidden from the active list.`)) return;
                try { await del(`/employees/${e.id}`); toast(`${e.full_name} archived`); reloadAll(); }
                catch (err) { errToast(err); } }}>{I.archive} Archive person</button>}
              {isHR && archived && <button role="menuitem" onClick={async () => { setMenuId(null);
                try { await patch(`/employees/${e.id}`, { status: 'active' }); toast(`${e.full_name} restored`); reloadAll(); }
                catch (err) { errToast(err); } }}>{I.refresh} Restore person</button>}
            </div>}
          </div></td></tr>; })}</tbody>
      </table></div>
      : <div className="ppl-empty"><b>No people found</b>
          {q || dept || role || status || peopleFilter ? 'Try clearing a filter — or add someone new.'
            : 'Add your first person, or import a spreadsheet of your team.'}</div>}
    </div>
    {showAdd && <AddPerson roles={asList(roles.data)} close={() => setShowAdd(false)} done={() => { setShowAdd(false); reloadAll(); }} />}
    {showImport && <ImportPeople close={() => setShowImport(false)} done={() => { setShowImport(false); reloadAll(); }} />}
  </div>;
}

function AddPerson({ roles, close, done }: Any) {
  useEscape(close);
  const [f, setF] = useState<Any>({ full_name: '', email: '', department: '', designation: '', years_experience: 0, job_role_id: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: Any) => setF({ ...f, [k]: e.target.value });
  return <Modal title="Add a person" onClose={close}><form className="space-y-3" onSubmit={async e => {
    e.preventDefault();
    const years = Number(f.years_experience);
    if (!f.full_name.trim() || !f.email.trim()) { toast('Name and work email are required', 'err'); return; }
    if (Number.isNaN(years) || years < 0 || years > 70) { toast('Years of experience must be between 0 and 70', 'err'); return; }
    setBusy(true);
    try { await post('/employees', { ...f, full_name: f.full_name.trim(), email: f.email.trim(),
        department: f.department.trim(), designation: f.designation.trim(),
        years_experience: years, job_role_id: f.job_role_id ? Number(f.job_role_id) : null });
      toast(`${f.full_name.trim()} added`); done(); } catch (err) { errToast(err); } finally { setBusy(false); } }}>
    <Field label="Full name *"><Input required value={f.full_name} onChange={set('full_name')} /></Field>
    <Field label="Work email *"><Input required type="email" value={f.email} onChange={set('email')} /></Field>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Department"><Input value={f.department} onChange={set('department')} placeholder="e.g. Engineering" /></Field>
      <Field label="Job title"><Input value={f.designation} onChange={set('designation')} placeholder="e.g. Analyst" /></Field>
      <Field label="Years of experience"><Input type="number" min="0" max="70" value={f.years_experience} onChange={set('years_experience')} /></Field>
      <Field label="Role they should match"><Select value={f.job_role_id} onChange={set('job_role_id')}>
        <option value="">Decide later</option>{roles.map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
    </div>
    <div className="flex justify-end gap-2 pt-2"><Btn variant="secondary" onClick={close}>Cancel</Btn>
      <Btn type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add person'}</Btn></div></form></Modal>;
}

function ImportPeople({ close, done }: Any) {
  useEscape(close);
  const [preview, setPreview] = useState<Any>(null); const [busy, setBusy] = useState(false);
  const pick = async (file: File) => {
    if (!/\.(csv|xlsx)$/i.test(file.name)) { toast('Please choose a .csv or .xlsx file', 'err'); return; }
    if (file.size > 10 * 1024 * 1024) { toast('That file is over 10 MB — please split it and try again', 'err'); return; }
    setBusy(true); const fd = new FormData(); fd.append('file', file);
    try { setPreview(await post('/employees/import/preview', fd)); } catch (e) { errToast(e); } finally { setBusy(false); }
  };
  return <Modal title="Import people from a spreadsheet" onClose={close} wide>
    <p className="text-sm text-slate-600 mb-3">Upload a CSV or Excel (.xlsx) file with columns like <b>full_name, email, department, designation</b>.
      We will show you a preview first — nothing is saved until you confirm.</p>
    <Input type="file" accept=".csv,.xlsx" aria-label="Choose spreadsheet" disabled={busy}
      onChange={(e: Any) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) pick(f); }} />
    {busy && <div className="ppl-loading" role="status"><span className="ppl-spin">◌</span>Reading your file…</div>}
    {preview && <div className="mt-4 space-y-3">
      <p className="text-sm"><Badge tone="green">{preview.valid_count ?? preview.rows?.length ?? 0} ready to import</Badge>{' '}
        {!!preview.errors?.length && <Badge tone="red">{preview.errors.length} row(s) with problems</Badge>}</p>
      {!!preview.errors?.length && <ul className="text-sm text-red-700 bg-red-50 rounded-lg p-3 space-y-1">
        {preview.errors.map((x: Any, i: number) => <li key={i}>Row {x.row}: {x.error}</li>)}</ul>}
      {preview.rows?.length > 50 && <p className="text-sm text-slate-600">Showing the first 50 of {preview.rows.length} rows — all {preview.rows.length} will be imported.</p>}
      {!!preview.rows?.length && <div className="overflow-auto max-h-56 border border-slate-200 rounded-lg"><table className="w-full text-sm">
        <thead><tr className="bg-slate-50 text-left"><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Department</th></tr></thead>
        <tbody>{preview.rows.slice(0, 50).map((r: Any, i: number) => <tr key={i} className="border-t border-slate-100">
          <td className="p-2">{r.full_name || r.name}</td><td className="p-2">{r.email}</td><td className="p-2">{r.department || '—'}</td></tr>)}</tbody></table></div>}
      <div className="flex justify-end gap-2"><Btn variant="secondary" onClick={close}>Cancel</Btn>
        <Btn disabled={busy || !preview.rows?.length} onClick={async () => { setBusy(true);
          try { const r = await post('/employees/import/confirm', { rows: preview.rows });
            toast(`${r.created ?? preview.rows.length} people imported 🎉`); done(); } catch (e) { errToast(e); } finally { setBusy(false); } }}>
          Import these people</Btn></div></div>}
  </Modal>;
}

/* ---------------- Employee detail ---------------- */
export function EmployeeDetail({ id, user, back, roles = [], go, section }: Any) {
  const rawNav = go || (() => {});
  /* Employees only have My Profile / Training / Assessments / How It Works:
     never send them to a page their nav cannot show (dead click). */
  const nav = (page: string, params?: Any) => {
    if (user?.role === 'employee' && !['Training Plans', 'Assessments', 'How It Works', 'My Profile'].includes(page)) {
      toast('That view is for HR and managers — your skills, plan and assessments are on this page');
      return;
    }
    rawNav(page, params);
  };
  const emp = useFetch(() => get(`/employees/${id}`), [id]);
  const skills = useFetch(() => get(`/employees/${id}/skills`), [id]);
  const gap = useFetch(() => get(`/employees/${id}/gap-analysis`).catch(() => null), [id]);
  const history = useFetch(() => get(`/employees/${id}/gap-history`).catch(() => []), [id]);
  const docs = useFetch(() => get(`/documents?employee_id=${id}`).catch(() => []), [id]);
  const plans = useFetch(() => get(`/employees/${id}/learning-plans`).catch(() => []), [id]);
  const assess = useFetch(() => get(`/employees/${id}/assessments`).catch(() => []), [id]);
  const runs = useFetch(() => get(`/agent-runs?employee_id=${id}`).catch(() => []), [id]);
  const [paste, setPaste] = useState(''); const [busy, setBusy] = useState(''); const [workflow, setWorkflow] = useState<Any>(null);
  const [levels, setLevels] = useState<Any>({});
  const e: Any = emp.data || {};
  const isHR = HR_ROLES.includes(user?.role);
  const canEdit = isHR || user?.role === 'department_manager'; // review / re-check / plans (backend: HR + dept manager)
  const refresh = () => { emp.reload(); skills.reload(); gap.reload(); history.reload(); plans.reload(); runs.reload(); };
  const act = async (label: string, fn: () => Promise<Any>, ok: string) => {
    setBusy(label); try { const r = await fn(); toast(ok); refresh(); return r; }
    catch (err) { errToast(err); } finally { setBusy(''); }
  };
  const score = gap.data?.alignment_score ?? e.alignment_score;
  const r = readiness({ alignment_score: score, traffic_light: gap.data?.traffic_light ?? e.traffic_light });
  const cScore = useCountUp(score != null ? Math.round(score) : 0);
  const mounted = useMounted();
  useEffect(() => {
    if (!section || emp.loading) return;
    const alias: Any = { review: 'review', skills: 'review', evidence: 'review', gaps: 'gaps',
      readiness: 'gaps', plan: 'plan', training: 'plan', assessments: 'assessments',
      documents: 'documents', resume: 'documents', agent: 'agent' };
    scrollFlash('ppl-detail-' + (alias[section] || section), 450);
  }, [section, emp.loading, id]);
  if (emp.loading) return <div className="ppl"><div className="ppl-loading" role="status"><span className="ppl-spin">◌</span>Loading profile…</div></div>;
  if (emp.error) return <div className="ppl">{back && <button className="ppl-btn ppl-btn-sm ppl-back" onClick={back}>{I.back} Back to People</button>}
    <div className="ppl-error" role="alert"><span>{emp.error}</span><button onClick={emp.reload}>Try again</button></div></div>;
  const gapItems: Any[] = gap.data?.items || e.gaps?.items || [];
  const ringC = 2 * Math.PI * 44;
  const ringColour = r.tone === 'green' ? '#22c55e' : r.tone === 'amber' ? '#f59e0b' : r.tone === 'red' ? '#ef4444' : '#a8a29e';
  const head = (icon: Any, bg: string, fg: string, title: string, action?: Any) =>
    <div className="ppl-cardhead"><span className="ppl-headicon" style={{ background: bg, color: fg }}>{icon}</span>
      <h2>{title}</h2>{action && <span className="ppl-sp">{action}</span>}</div>;
  return <div className="ppl">
    {back && <button className="ppl-btn ppl-btn-sm ppl-back" onClick={back}>{I.back} Back to People</button>}
    <div className="ppl-card ppl-detailhead" style={{ marginTop: back ? 0 : 18 }}>
      <div className="ppl-detailwho">
        <span className="ppl-ava ppl-ava-lg" style={{ background: avaBg(e.full_name || '') }} aria-hidden>{initials(e.full_name)}</span>
        <div><h1>{e.full_name}</h1>
          <p className="ppl-detailmeta">{e.designation || 'Team member'}{e.department ? ` · ${e.department}` : ''} · {e.email}
            {e.years_experience != null ? ` · ${e.years_experience} yrs experience` : ''}<br />
            Role they should match: {e.job_role_name
              ? <button className="ppl-rolebtn" title={`See what ${e.job_role_name} requires`}
                  onClick={() => nav('Role Requirements', { role: e.job_role_name })}>{e.job_role_name}</button>
              : <b>Not set yet</b>}</p>
          <button className={`ppl-status ppl-status-${r.tone} ppl-cellbtn`} style={{ marginTop: 9 }}
            title="See skill gaps for this department"
            onClick={() => nav('Skill Gaps', e.department ? { dept: e.department } : {})}>
            {r.tone === 'green' ? I.checkSm : r.tone === 'grey' ? I.help : I.trend}{r.label}</button></div>
      </div>
      <div className="ppl-detailright">
        <div className="ppl-bigring sg-clickable" id="ppl-detail-readiness"
          {...cp(() => nav('Skill Gaps', e.department ? { dept: e.department } : {}), 'Go to Skill Gaps for this department')}
          aria-label={`Readiness ${score != null ? Math.round(score) + '%' : 'not known yet'} — ${r.label}. Go to Skill Gaps`}>
          <svg width="104" height="104" viewBox="0 0 104 104">
            <circle className="ppl-track" cx="52" cy="52" r="44" fill="none" strokeWidth="10" />
            <circle className="ppl-val" cx="52" cy="52" r="44" fill="none" strokeWidth="10" stroke={ringColour}
              strokeDasharray={ringC} strokeDashoffset={mounted ? ringC * (1 - Math.max(0, Math.min(100, score ?? 0)) / 100) : ringC} /></svg>
          <div className="ppl-bigringtxt"><b>{score != null ? `${cScore}%` : '—'}</b><span>readiness</span></div></div>
        {canEdit && <div className="ppl-detailactions">
          {isHR && <select aria-label="Assign role" value={e.job_role_id || ''} className="ppl-select"
            onChange={async (ev: Any) => act('role', () => patch(`/employees/${id}`, { job_role_id: ev.target.value ? Number(ev.target.value) : null }), 'Role updated')}>
            <option value="">Set role…</option>{roles.map((ro: Any) => <option key={ro.id} value={ro.id}>{ro.name}</option>)}</select>}
          <button className="ppl-btn ppl-btn-sm" disabled={!!busy} onClick={() => act('gap', () => post(`/employees/${id}/gap-analysis`), 'Readiness re-checked')}>
            {I.refresh}{busy === 'gap' ? 'Checking…' : 'Re-check readiness'}</button>
          {isHR && <button className="ppl-btn ppl-btn-sm ppl-btn-danger" disabled={!!busy} onClick={async () => { if (!confirm(`Archive ${e.full_name}? They will be hidden from the active list.`)) return;
            const r = await act('del', () => del(`/employees/${id}`), 'Person archived'); if (r !== undefined) back?.(); }}>{I.archive}Archive</button>}
        </div>}
      </div>
      {gap.data?.summary && <p className="ppl-summary" style={{ flexBasis: '100%' }}>
        {typeof gap.data.summary === 'string' ? gap.data.summary
          : `${gap.data.summary.no_gap || 0} requirement(s) met · ${gap.data.summary.confirmed_gap || 0} confirmed gap(s) · ${gap.data.summary.potential_gap || 0} claimed but unconfirmed · ${gap.data.summary.insufficient_evidence || 0} not enough information yet`}</p>}
    </div>

    {canEdit && <div className="ppl-card ppl-agent sg-clickable" id="ppl-detail-agent" style={{ animationDelay: '.1s' }}
      {...cp(() => nav('Agent Activity', asList(runs.data)[0]?.status ? { status: asList(runs.data)[0].status } : {}), 'Go to Agent Activity')}>
      {head(I.bot, 'var(--tint-purple-bg)', 'var(--tint-purple-fg)', 'Let the assistant do the legwork',
        isHR ? <button className="ppl-btn ppl-btn-primary" disabled={!!busy}
          onClick={async ev => { stop(ev); const res = await act('wf', () => post(`/employees/${id}/agent-workflow`), 'Assistant finished — please review below'); if (res) setWorkflow(res); }}>
          {I.play}{busy === 'wf' ? 'Working…' : 'Run full check'}</button>
        : <span className="ppl-muted">HR runs the full check</span>)}
      <p className="ppl-muted">Reads the resume, finds skills with evidence, compares them with the role, and drafts a training plan.
        You stay in control: nothing counts as confirmed until you approve it.</p>
      {workflow?.steps && <ol className="ppl-steps">{workflow.steps.map((s: Any, i: number) => {
        const done = s.status === 'done' || s.status === 'completed';
        const wait = /wait|paus|review/.test(String(s.status));
        const failed = /fail|error|block/.test(String(s.status));
        return <li key={i} style={{ animationDelay: `${i * 0.09}s` }}>
          <span className={`ppl-stepicon ${done ? 'ppl-step-done' : wait ? 'ppl-step-wait' : failed ? 'ppl-step-err' : 'ppl-step-run'}`}>
            {done ? '✓' : wait ? 'Ⅱ' : failed ? '✕' : '…'}</span>
          <span><b>{s.label || s.agent}</b>{s.detail ? <span className="ppl-muted"> — {s.detail}</span> : ''}</span></li>; })}</ol>}
      {workflow?.status && String(workflow.status).match(/wait|paus|review/i) && <div className="ppl-paused">
        <span>Paused for your approval of the skills below.</span>
        <button className="ppl-btn ppl-btn-primary ppl-btn-sm" onClick={async ev => { stop(ev); const ids = asList(skills.data).filter((s: Any) => s.verification_status === 'pending_review').map((s: Any) => s.id);
          const res = await act('resume', () => post(`/agent-runs/${workflow.workflow_id}/resume`, { approved_skill_ids: ids }), 'Approved — finishing up'); if (res) setWorkflow(res); }}>
          Approve listed skills & continue</button></div>}
      {!!asList(runs.data).length && <details className="ppl-details" onClick={stop}><summary>Previous assistant runs</summary>
        <ul>{asList(runs.data).map((run: Any, i: number) =>
          <li key={i} className="ppl-celllink" title="Go to Agent Activity"
            onClick={() => nav('Agent Activity', run.status ? { status: run.status } : {})}>
            {fmtDate(run.created_at)} — {run.status}{run.detail ? `: ${run.detail}` : ''}</li>)}</ul></details>}
    </div>}

    <div className="ppl-cols">
      <div className="ppl-card" id="ppl-detail-review" style={{ animationDelay: '.16s' }}>
        {head(I.spark, 'var(--tint-green-bg)', 'var(--tint-green-fg)', 'Skills and evidence',
          <button className="ppl-viewall" onClick={() => nav('Skills Library')}>Skills Library →</button>)}
        <p className="ppl-muted" style={{ marginBottom: 14 }}>“Claimed” is what the resume suggests. “Confirmed” is what you have verified — only confirmed skills count toward readiness.</p>
        {skills.loading ? <div className="ppl-loading" role="status"><span className="ppl-spin">◌</span>Loading skills…</div>
        : asList(skills.data).length ? asList(skills.data).map((s: Any, i: number) => {
          const confirmed = ['approved', 'confirmed', 'verified'].includes(s.verification_status);
          const rejected = s.verification_status === 'rejected';
          return <div key={s.id} className="ppl-skill sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.06}s` }}
            {...cp(() => nav('Skills Library', { skill: s.skill_name, ...(s.category ? { category: s.category } : {}) }),
              `Go to ${s.skill_name} in the Skills Library`)}>
            <div className="ppl-skilltop">
              <span className="ppl-skillname">{s.skill_name}{s.category && <span className="ppl-tag">{s.category}</span>}</span>
              <span className={`ppl-status ${confirmed ? 'ppl-status-green' : rejected ? 'ppl-status-red' : 'ppl-status-amber'}`}>
                {confirmed ? <>{I.checkSm}Confirmed</> : rejected ? <>{I.x}Rejected</> : <>{I.hourSm}Needs your review</>}</span></div>
            <p className="ppl-skillmeta">Claimed: <b>{lvl(s.claimed_level)}</b> · Confirmed: <b>{lvl(s.verified_level)}</b>
              {s.confidence != null ? ` · Confidence ${Math.round(s.confidence * (s.confidence <= 1 ? 100 : 1))}%` : ''}{s.source ? ` · Found in ${s.source}` : ''}</p>
            {s.evidence && <blockquote className="ppl-evidence">“{s.evidence}”</blockquote>}
            {canEdit && !rejected && <div className="ppl-skillactions">
              <select aria-label={`Confirmed level for ${s.skill_name}`} className="ppl-select" onClick={stop}
                value={levels[s.id] ?? s.verified_level ?? s.claimed_level ?? 3}
                onChange={(ev: Any) => setLevels({ ...levels, [s.id]: Number(ev.target.value) })}>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</select>
              <button className="ppl-btn ppl-btn-primary ppl-btn-sm" disabled={!!busy}
                onClick={ev => { stop(ev); act('rev', () => post(`/employees/${id}/skills/${s.id}/review`,
                  { action: 'confirm', verified_level: levels[s.id] ?? s.verified_level ?? s.claimed_level ?? 3, tier: s.tier }), `${s.skill_name} confirmed ✓`); }}>
                {I.checkSm}Confirm</button>
              <button className="ppl-btn ppl-btn-sm" disabled={!!busy}
                onClick={ev => { stop(ev); act('rev', () => post(`/employees/${id}/skills/${s.id}/review`, { action: 'reject' }), `${s.skill_name} rejected`); }}>Reject</button>
            </div>}
          </div>; })
        : <div className="ppl-empty"><b>No skills found yet</b>Paste a resume or upload a document, then run the full check.</div>}
      </div>

      <div className="ppl-stack">
        {(canEdit || user?.role === 'employee') && <div className="ppl-card" id="ppl-detail-documents" style={{ animationDelay: '.22s' }}>
          {head(I.file, 'var(--tint-blue-bg)', 'var(--tint-blue-fg)', 'Resume')}
          {e.resume_text && <details className="ppl-details" style={{ marginTop: 0, marginBottom: 12 }}>
            <summary>View saved resume text</summary><pre className="ppl-resumeview">{e.resume_text}</pre></details>}
          <textarea rows={5} className="ppl-textarea" placeholder="Paste resume text here…" value={paste}
            onChange={(ev: Any) => setPaste(ev.target.value)} aria-label="Paste resume text" />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 9, marginTop: 12 }}>
            {isHR && <button className="ppl-btn ppl-btn-primary ppl-btn-sm" disabled={!!busy}
              onClick={async () => {
                if (!paste.trim() && !e.resume_text) { toast('Paste resume text or upload a document first', 'err'); return; }
                const res = await act('ext', () => post(`/employees/${id}/extract`, paste.trim() ? { text: paste } : {}),
                  'Resume checked — review the skills found');
                if (res?.engine) toast(`Checked using: ${res.engine}`);
                if (res && !(res.extracted?.length)) toast('No skills were found in that text — try the full resume', 'err');
              }}>
              {I.search}{busy === 'ext' ? 'Reading…' : 'Find skills in resume'}</button>}
            <label className="ppl-btn ppl-btn-sm" style={{ cursor: 'pointer' }}>
              {I.upload}Upload document
              <input type="file" style={{ display: 'none' }} accept=".pdf,.docx,.txt,.csv,.xlsx" onChange={async (ev: Any) => {
                const f = ev.target.files?.[0]; ev.target.value = ''; if (!f || busy) return;
                if (!/\.(pdf|docx|txt|csv|xlsx)$/i.test(f.name)) { toast('Use a PDF, DOCX, TXT, CSV or XLSX file', 'err'); return; }
                if (f.size > 10 * 1024 * 1024) { toast('That file is over 10 MB', 'err'); return; }
                const fd = new FormData();
                fd.append('file', f); fd.append('employee_id', String(id));
                await act('doc', () => post('/documents/upload', fd), 'Document uploaded'); docs.reload(); }} /></label>
          </div>
          {!!asList(docs.data).length && <ul className="ppl-doclist">{asList(docs.data).map((d: Any) =>
            <li key={d.id} className="sg-clickable" {...cp(() => scrollFlash('ppl-detail-documents', 60), 'Document on this profile')}>
              <span>{d.filename}</span><span>{d.status} · {fmtDate(d.created_at)}</span></li>)}</ul>}
        </div>}

        <div className="ppl-card sg-clickable" id="ppl-detail-gaps" style={{ animationDelay: '.28s' }}
          {...cp(() => nav('Skill Gaps', e.department ? { dept: e.department } : {}), 'Go to Skill Gaps for this department')}>
          {head(I.gap, 'var(--tint-rose-bg)', 'var(--tint-rose-fg)', 'Gap check against the role')}
          {gapItems.length ? gapItems.map((g: Any, i: number) => {
            const state = String(g.state || '');
            const kind = state.match(/met|no_gap|ok/i) ? ['var(--tint-green-bg)', 'var(--tint-green-fg)', '✓']
              : state.match(/unknown|no_info|missing|insufficient/i) ? ['var(--tint-grey-bg)', 'var(--tint-grey-fg)', '?']
              : state.match(/potential|unverified/i) ? ['var(--tint-amber-bg)', 'var(--tint-amber-fg)', '!'] : ['var(--tint-rose-bg)', 'var(--tint-rose-fg)', '✕'];
            return <div key={i} className="ppl-gapitem sg-clickable" style={{ animationDelay: `${Math.min(i, 10) * 0.05}s` }}
              {...cp(() => nav('Skill Gaps', { skill: g.skill_name, ...(e.department ? { dept: e.department } : {}) }),
                `Go to ${g.skill_name} in Skill Gaps`)}
              onClick={ev => { stop(ev); nav('Skill Gaps', { skill: g.skill_name, ...(e.department ? { dept: e.department } : {}) }); }}>
              <span className="ppl-gapdot" style={{ background: kind[0], color: kind[1], fontWeight: 800, fontSize: 13 }}>{kind[2]}</span>
              <div><p><b>{g.skill_name}</b>{g.mandatory ? ' (must-have)' : ''} — needs {lvl(g.required_level)}, confirmed {lvl(g.verified_level)}
                {g.claimed_level ? `, claimed ${lvl(g.claimed_level)}` : ''}</p>
                {g.explanation && <p className="ppl-gapexp">{g.explanation}</p>}</div></div>; })
          : <div className="ppl-empty"><b>No gap check yet</b>Set a role for this person, then re-check readiness.</div>}
          {!!asList(history.data).length && <div className="ppl-history"><h4>Readiness history</h4>
            <ul>{asList(history.data).map((h: Any) =>
              <li key={h.id} className="ppl-celllink" title="See readiness trends"
                onClick={ev => { stop(ev); nav('Skill Gaps', { section: 'trends', ...(e.department ? { dept: e.department } : {}) }); }}>
                <span>{fmtDate(h.created_at)}</span><b>{Math.round(h.alignment_score)}%</b></li>)}</ul></div>}
        </div>

        <div className="ppl-card sg-clickable" id="ppl-detail-plan" style={{ animationDelay: '.34s' }}
          {...cp(() => nav('Training Plans', { planEmpId: id }), 'Go to Training Plans for this person')}>
          {head(I.plan, 'var(--tint-purple-bg)', 'var(--tint-purple-fg)', 'Training plan', canEdit ?
            <button className="ppl-btn ppl-btn-sm" disabled={!!busy}
              onClick={ev => { stop(ev); act('plan', () => post(`/employees/${id}/learning-plans/generate`), 'Training plan created'); }}>Create plan</button> : null)}
          <PlanList plans={asList(plans.data)} canEdit={canEdit} reload={plans.reload} go={nav} empId={id} />
        </div>

        <div className="ppl-card sg-clickable" id="ppl-detail-assessments" style={{ animationDelay: '.4s' }}
          {...cp(() => nav('Assessments', { empId: id }), 'Go to Assessments for this person')}>
          {head(I.award, 'var(--tint-amber-bg)', 'var(--tint-amber-fg)', 'Assessments')}
          {asList(assess.data).length ? <ul className="ppl-assess">{asList(assess.data).map((a: Any, i: number) =>
            <li key={i} className="sg-clickable"
              {...cp(() => nav('Assessments', a.skill_name ? { skill: a.skill_name, empId: id } : { empId: id }), 'Go to Assessments')}
              onClick={ev => { stop(ev); nav('Assessments', a.skill_name ? { skill: a.skill_name, empId: id } : { empId: id }); }}>
              <span>{a.title || a.skill_name || 'Assessment'}</span>
              <span className={`ppl-status ${a.status === 'completed' ? 'ppl-status-green' : 'ppl-status-amber'}`}>
                {a.score != null ? `${Math.round(a.score)}%` : a.status || 'Assigned'}</span></li>)}</ul>
          : <div className="ppl-empty"><b>No assessments yet</b>Assign one from the Assessments page to verify a skill.</div>}
        </div>
      </div>
    </div>
  </div>;
}

export function PlanList({ plans, canEdit, reload, go, empId }: Any) {
  const mounted = useMounted();
  const [generating, setGenerating] = useState(false);
  const [busyPlan, setBusyPlan] = useState<Any>(null);
  const [savingItem, setSavingItem] = useState<Any>(null);
  if (!plans.length) return <div className="ppl-empty"><b>No training plan yet</b>
    Generate one from this person's confirmed gaps — it will target the biggest gaps first.
    {canEdit && empId ? <div style={{ marginTop: 16 }}>
      <button className="ppl-btn ppl-btn-primary" disabled={generating}
        onClick={async ev => { stop(ev); setGenerating(true);
          try { await post(`/employees/${empId}/learning-plans/generate`); toast('Training plan generated ✓'); reload(); }
          catch (err) { errToast(err); } finally { setGenerating(false); } }}>
        {I.spark}{generating ? 'Generating…' : 'Generate training plan'}</button></div> : null}</div>;
  return <div>{plans.map((p: Any) => {
    const items: Any[] = p.items || [];
    const doneCount = items.filter((it: Any) => it.status === 'completed').length;
    const pct = items.length ? (doneCount / items.length) * 100 : 0;
    return <div key={p.id} className="ppl-plan">
    <div className="ppl-planhead">
      <span className="ppl-plantitle">Plan
        <span className={`ppl-status ${p.status === 'approved' ? 'ppl-status-green' : 'ppl-status-amber'}`}>{p.status}</span>
        {!!items.length && <span className="ppl-tag">{doneCount} of {items.length} done</span>}</span>
      {canEdit && p.status !== 'approved' && <button className="ppl-btn ppl-btn-primary ppl-btn-sm" disabled={busyPlan === p.id}
        onClick={async ev => { stop(ev); setBusyPlan(p.id);
          try { await post(`/learning-plans/${p.id}/approve`); toast('Plan approved ✓'); reload(); }
          catch (err) { errToast(err); } finally { setBusyPlan(null); } }}>
        {I.checkSm}{busyPlan === p.id ? 'Approving…' : 'Approve plan'}</button>}</div>
    {!!items.length && <div className="ppl-planbar" role="progressbar" aria-valuenow={Math.round(pct)} aria-label="Plan progress">
      <div className="ppl-planfill" style={{ width: `${mounted ? pct : 0}%` }} /></div>}
    <ol className="ppl-planitems">{items.map((it: Any) =>
      <li key={it.id} className={`ppl-planitem ${it.status === 'completed' ? 'ppl-done' : ''} ${go ? 'sg-clickable' : ''}`}
        {...(go ? cp(() => go('Training Plans', empId ? { planEmpId: empId } : {}), 'Go to Training Plans') : {})}
        onClick={go ? (ev: Any) => { stop(ev); go('Training Plans', empId ? { planEmpId: empId } : {}); } : undefined}>
      <p><b>{it.phase ? `${it.phase}: ` : ''}{it.title}</b> {it.skill_name && (go
        ? <button className="ppl-tag ppl-tag-blue ppl-cellbtn" title={`Go to ${it.skill_name} in the Skills Library`}
            onClick={ev => { stop(ev); go('Skills Library', { skill: it.skill_name }); }}>{it.skill_name}</button>
        : <span className="ppl-tag ppl-tag-blue">{it.skill_name}</span>)}</p>
      {it.objective && <p>Goal: {it.objective}</p>}
      <p>{it.resource_title ? `${it.resource_title} · ` : ''}{it.estimated_duration || ''}{it.difficulty ? ` · ${it.difficulty}` : ''}</p>
      {it.assignment && <p>Practice: {it.assignment}</p>}
      {it.completion_criteria && <p>Done when: {it.completion_criteria}</p>}
      {it.assessment_criteria && <p>Checked by: {it.assessment_criteria}</p>}
      <div className="ppl-planrow">
        <span className={`ppl-status ${it.status === 'completed' ? 'ppl-status-green' : it.status === 'in_progress' ? 'ppl-status-amber' : 'ppl-status-grey'}`}>
          {String(it.status || 'not started').replace('_', ' ')}</span>
        <select aria-label="Update progress" className="ppl-select" onClick={stop} value={it.status || 'not_started'} disabled={savingItem === it.id}
          onChange={async (ev: Any) => { setSavingItem(it.id);
            try { await patch(`/learning-plan-items/${it.id}`, { status: ev.target.value }); toast('Progress saved'); reload(); }
            catch (err) { errToast(err); } finally { setSavingItem(null); } }}>
          <option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed ✓</option></select></div>
    </li>)}</ol></div>; })}</div>;
}
