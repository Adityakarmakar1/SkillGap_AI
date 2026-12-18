import { useEffect, useState } from 'react';
import { get, post, patch, put, download, toast, errToast, type Any } from '../api';
import { useFetch, asList, fmtDate, LEVELS, clickProps, stop, scrollFlash } from '../ui';
import { SimpleForm } from './Manage';
import './misc.css';

/* Reports · Integrations · How It Works · Settings — reference-matched.
   All API calls preserved from the previous Misc.tsx; real data only.
   Agent Activity now lives in ./AgentActivity.tsx. */

const ic = (d: Any, s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  people: ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>, 26),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5M3 17.5l9 5 9-5" /></>, 25),
  brief: ic(<><rect x="3" y="7.5" width="18" height="12.5" rx="2.5" /><path d="M9 7.5V6a3 3 0 0 1 3-3h0a3 3 0 0 1 3 3v1.5M3 13h18" /></>, 25),
  person: ic(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.4-3.8 4.2-5.5 7.5-5.5s6.1 1.7 7.5 5.5" /></>, 25),
  cap: ic(<><path d="M12 4 22 9l-10 5L2 9Z" /><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5" /></>, 26),
  award: ic(<><circle cx="12" cy="9" r="5.5" /><path d="m8.8 13.5-2 7 5.2-2.8 5.2 2.8-2-7" /></>, 25),
  sheet: ic(<><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M4 9h16M4 15h16M10 3v18M16 3v18" /></>, 17),
  doc: ic(<><path d="M6 2.5h8L19 7.5v14H6Z" /><path d="M13.5 2.5v5.5H19M9 13h6M9 17h6" /></>, 17),
  play: ic(<path d="M7 4.5v15l13-7.5Z" />, 15),
  search: ic(<><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>, 20),
  code: ic(<path d="m8 7-5 5 5 5M16 7l5 5-5 5" />, 20),
  bars: ic(<path d="M5 20v-6M11 20V5M17 20v-9M3 20h18" />, 20),
  bell: ic(<><path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.8 3h15.6Z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></>, 20),
  cal: ic(<><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /></>, 20),
  grid: ic(<><rect x="3.5" y="3.5" width="17" height="17" rx="2" /><path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" /></>, 20),
  book: ic(<><path d="M12 6c-1.8-1.6-4.2-2.3-8-2.3v14.6c3.8 0 6.2.7 8 2.3 1.8-1.6 4.2-2.3 8-2.3V3.7c-3.8 0-6.2.7-8 2.3Z" /><path d="M12 6v14.6" /></>, 26),
  calc: ic(<><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01" /></>, 25),
  scale: ic(<><path d="M12 3v18M6 21h12M12 6H5m7 0h7M5 6l-2.5 6a3.6 3.6 0 0 0 5 0L5 6ZM19 6l-2.5 6a3.6 3.6 0 0 0 5 0L19 6Z" /></>, 25),
  flag: ic(<><path d="M5 21V4" /><path d="M5 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0" /></>, 24),
  target: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 25),
  shield: ic(<><path d="M12 3 5 5.5v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10v-5Z" /><path d="m9 11.5 2.2 2.2L15.5 9.5" /></>, 25),
  checkCircle: ic(<><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></>, 25),
  xCircle: ic(<><circle cx="12" cy="12" r="9" /><path d="m9.5 9.5 5 5m0-5-5 5" /></>, 25),
  robot: ic(<><rect x="4" y="8" width="16" height="11" rx="4" /><path d="M12 8V4.5M12 4.5h.01" /><circle cx="9" cy="13" r="1.1" fill="currentColor" /><circle cx="15" cy="13" r="1.1" fill="currentColor" /><path d="M9.5 16.5c.8.7 4.2.7 5 0M2.5 12.5v3M21.5 12.5v3" /></>, 25),
  plug: ic(<><path d="M9 2.5v5M15 2.5v5M6 7.5h12V11a6 6 0 0 1-12 0Z" /><path d="M12 17v4.5" /></>, 25),
  lock: ic(<><rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" /><circle cx="12" cy="15.5" r="1.4" fill="currentColor" /></>, 25),
  building: ic(<><path d="M4 21V5a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 15 5v16M15 10h3.5A1.5 1.5 0 0 1 20 11.5V21M2.5 21h19" /><path d="M7.5 7h.01M11 7h.01M7.5 11h.01M11 11h.01M7.5 15h.01M11 15h.01" /></>, 26),
  gear: ic(<><circle cx="12" cy="12" r="3.4" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>, 25),
  arrow: <span aria-hidden>→</span>,
};

/* Clickable element nested inside a clickable card: never trigger the parent. */
const innerClick = (fn: () => void, label: string) => ({
  role: 'link' as const, tabIndex: 0, 'aria-label': label, title: label,
  onClick: (e: Any) => { stop(e); fn(); },
  onKeyDown: (e: Any) => { stop(e); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } },
});
const noNav = () => {};

function Hero({ p, title, sub, art }: Any) {
  return <header className={`${p}-hero`}>{art}
    <div className={`${p}-hero-text`}><h1>{title}</h1><p>{sub}</p></div></header>;
}
const Waves = ({ id }: Any) => <>
  <path d="M60 190 C 170 110, 250 220, 360 150 C 420 112, 470 130, 520 105 L520 230 L60 230Z" fill="#c4b5fd" opacity=".28" />
  <path d="M90 210 C 200 140, 290 230, 400 168 C 450 140, 490 150, 520 135 L520 230 L90 230Z" fill="#a78bfa" opacity=".22" />
  <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#a855f7" /><stop offset="1" stopColor="#6d28d9" /></linearGradient></defs></>;

/* Cute robot, recreated inline (shared by How It Works hero) */
function Robot({ x, y, s = 1, laptop = true }: Any) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><g style={{ animation: 'repBob 4.5s ease-in-out infinite' }}>
    <ellipse cx="0" cy="88" rx="52" ry="9" fill="#7c3aed" opacity=".14" />
    <path d="M-34 34 C-52 44,-56 62,-48 76" stroke="#e9e4fb" strokeWidth="15" strokeLinecap="round" fill="none" />
    <path d="M34 34 C52 28,58 14,54 2" stroke="#e9e4fb" strokeWidth="15" strokeLinecap="round" fill="none" />
    <circle cx="54" cy="0" r="9" fill="#a855f7" />
    <rect x="-36" y="26" width="72" height="56" rx="24" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
    <circle cx="0" cy="50" r="9" fill="#ede9fe" /><path d="M-4 50l3 3 5-6" stroke="#7c3aed" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <rect x="-46" y="-44" width="92" height="74" rx="34" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
    <rect x="-58" y="-22" width="13" height="30" rx="6.5" fill="#a855f7" />
    <rect x="45" y="-22" width="13" height="30" rx="6.5" fill="#a855f7" />
    <rect x="-36" y="-34" width="72" height="54" rx="25" fill="#241055" />
    <g className="how-robot-eyes">
      <path d="M-22 -8c3-5 9-5 12 0" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M10 -8c3-5 9-5 12 0" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
    <path d="M-8 7c5 5 11 5 16 0" stroke="#c084fc" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <circle cx="-27" cy="4" r="5" fill="#f9a8d4" opacity=".75" /><circle cx="27" cy="4" r="5" fill="#f9a8d4" opacity=".75" />
    <path d="M0 -44v-12" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round" /><circle cx="0" cy="-60" r="6" fill="#fbbf24" />
    {laptop && <g><rect x="-40" y="58" width="80" height="34" rx="7" fill="url(#howGrad)" />
      <path d="M-6 68l12 7-12 7Z" fill="#fff" opacity=".92" /></g>}
  </g></g>;
}

/* ---------------- Reports ---------------- */
function ReportsArt() {
  return <svg className="rep-art" viewBox="0 0 520 230" aria-hidden>
    <Waves id="repGrad" />
    <g transform="translate(318 26) rotate(-4)"><g style={{ animation: 'repBob 5.5s ease-in-out infinite' }}>
      <rect x="-8" y="6" width="196" height="140" rx="16" fill="#c084fc" opacity=".45" />
      <rect width="196" height="140" rx="16" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      <line x1="98" y1="10" x2="98" y2="130" stroke="#ede9fe" strokeWidth="3" />
      {[26, 44, 62, 84].map((h, i) => <rect key={i} x={18 + i * 19} y={102 - h} width="12" height={h} rx="3"
        fill={i === 3 ? '#7c3aed' : '#c4b5fd'} />)}
      <line x1="14" y1="104" x2="88" y2="104" stroke="#ddd6fe" strokeWidth="3" strokeLinecap="round" />
      <circle cx="146" cy="62" r="30" fill="none" stroke="#e9e4fb" strokeWidth="15" />
      <circle cx="146" cy="62" r="30" fill="none" stroke="#38bdf8" strokeWidth="15" strokeDasharray="120 188"
        transform="rotate(-90 146 62)" strokeLinecap="round" />
      <rect x="118" y="112" width="58" height="8" rx="4" fill="#e9e4fb" />
      <g transform="translate(168 112)"><rect width="52" height="52" rx="14" fill="url(#repGrad)" />
        <path d="M26 13v20m0 0-8-8m8 8 8-8M15 38h22" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>
    </g></g>
    <path d="M282 52l2.4 6 6 2.4-6 2.4L282 69l-2.4-6.2-6-2.4 6-2.4Z" fill="#fbbf24" />
  </svg>;
}

const REPORT_DEFS = [
  { type: 'org', t: 'Whole Organisation', s: 'Readiness and gaps across everyone.', icon: I.people, tone: 'purple', art: 'wave', dest: 'Team Overview' },
  { type: 'department', t: 'By Department', s: 'Compare departments side by side.', icon: I.layers, tone: 'blue', art: 'barsBlue', dest: 'Skill Gaps' },
  { type: 'role', t: 'By Role', s: 'How each role’s requirements are being met.', icon: I.brief, tone: 'green', art: 'barsGreen', dest: 'Role Requirements' },
  { type: 'employee', t: 'One Person', s: 'A single person’s skills, gaps and plan.', icon: I.person, tone: 'orange', art: 'person', dest: 'People' },
  { type: 'learning', t: 'Training Progress', s: 'Plans created, approved and completed.', icon: I.cap, tone: 'purple', art: 'donut', dest: 'Training Plans' },
  { type: 'assessment', t: 'Assessment Results', s: 'Scores and who still needs review.', icon: I.award, tone: 'pink', art: 'assess', dest: 'Assessments' },
];

function TrainingDonut({ emps }: Any) {
  const [stats, setStats] = useState<Any>(null);
  useEffect(() => {
    let live = true;
    const list = asList(emps);
    if (!list.length) { setStats({ done: 0, prog: 0, not: 0, total: 0 }); return; }
    Promise.all(list.map((e: Any) => get(`/employees/${e.id}/learning-plans`).catch(() => [])))
      .then(all => {
        if (!live) return;
        let done = 0, prog = 0, not = 0;
        all.flatMap((p: Any) => asList(p)).forEach((plan: Any) =>
          (plan.items || []).forEach((it: Any) => {
            if (it.status === 'completed') done++;
            else if (it.status === 'in_progress') prog++;
            else not++;
          }));
        setStats({ done, prog, not, total: done + prog + not });
      });
    return () => { live = false; };
  }, [emps]);
  const C = 2 * Math.PI * 46;
  if (!stats) return <p className="rep-note"><span className="rep-spin" />Counting real training items…</p>;
  if (!stats.total) return <div className="rep-donut-wrap">
    <div className="rep-donut"><svg width="112" height="112" viewBox="0 0 112 112">
      <circle cx="56" cy="56" r="46" fill="none" stroke="#e9e4fb" strokeWidth="15" /></svg><b>—</b></div>
    <p className="rep-note">No training items yet — create a plan and real progress will appear here.</p></div>;
  const pct = (n: number) => Math.round((n / stats.total) * 100);
  const donePct = pct(stats.done);
  return <div className="rep-donut-wrap">
    <div className="rep-donut" role="img" aria-label={`${donePct}% of training items completed`}>
      <svg width="112" height="112" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r="46" fill="none" stroke="#e9e4fb" strokeWidth="15" />
        <circle cx="56" cy="56" r="46" fill="none" stroke="#a78bfa" strokeWidth="15" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - (stats.done + stats.prog) / stats.total)} />
        <circle cx="56" cy="56" r="46" fill="none" stroke="#7c3aed" strokeWidth="15" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - stats.done / stats.total)} />
      </svg><b>{donePct}%</b></div>
    <div className="rep-legend">
      <div><i style={{ background: '#7c3aed' }} />Completed ({stats.done})<b>{donePct}%</b></div>
      <div><i style={{ background: '#a78bfa' }} />In Progress ({stats.prog})<b>{pct(stats.prog)}%</b></div>
      <div><i style={{ background: 'var(--sg-track)' }} />Not Started ({stats.not})<b>{pct(stats.not)}%</b></div>
    </div></div>;
}

function ReportArt({ kind, emps }: Any) {
  if (kind === 'wave') return <svg className="rep-wave" viewBox="0 0 300 96" aria-hidden>
    <defs><linearGradient id="repWaveFill" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#c084fc" stopOpacity=".5" /><stop offset="1" stopColor="#c084fc" stopOpacity=".03" /></linearGradient></defs>
    <path d="M4 78 C 50 78, 66 44, 104 50 C 140 56, 150 82, 188 66 C 226 50, 240 22, 292 14 L292 94 L4 94Z" fill="url(#repWaveFill)" />
    <path className="rep-wave-line" d="M4 78 C 50 78, 66 44, 104 50 C 140 56, 150 82, 188 66 C 226 50, 240 22, 292 14"
      fill="none" stroke="#a855f7" strokeWidth="3.5" strokeLinecap="round" />
    <circle cx="292" cy="14" r="6" fill="#7c3aed" stroke="#fff" strokeWidth="2.5" /></svg>;
  if (kind === 'barsBlue' || kind === 'barsGreen') {
    const cols = kind === 'barsBlue'
      ? ['#bfdbfe', '#93c5fd', '#7dd3fc', '#60a5fa', '#3b82f6', '#2563eb']
      : ['#bbf7d0', '#86efac', '#6ee7b7', '#4ade80', '#22c55e', '#16a34a'];
    const hs = kind === 'barsBlue' ? [22, 34, 46, 60, 74, 88] : [30, 44, 58, 72, 88, 88];
    return <div className="rep-bars" aria-hidden>{hs.map((h, i) =>
      <span key={i} className="rep-bar" style={{ height: h, background: `linear-gradient(180deg,${cols[i]},${cols[i]}cc)`, animationDelay: `${i * 0.1}s` }} />)}</div>;
  }
  if (kind === 'person') return <div className="rep-person-art" aria-hidden>
    <span className="rep-person-ava">{I.person}</span>
    <span className="rep-person-lines">
      <span className="rep-person-line"><i style={{ width: '78%' }} /></span>
      <span className="rep-person-line"><i style={{ width: '58%', animationDelay: '.15s' }} /></span>
    </span></div>;
  if (kind === 'donut') return <TrainingDonut emps={emps} />;
  return <div className="rep-assess-art" aria-hidden>
    <div className="rep-assess-bars">{[30, 48, 66, 86].map((h, i) =>
      <span key={i} className="rep-bar" style={{ height: h, width: 26, background: ['var(--sg-track)', '#c4b5fd', '#a78bfa', '#8b5cf6'][i], animationDelay: `${i * 0.1}s` }} />)}</div>
    <div className="rep-assess-rows">
      {[['ok', '✓'], ['ok', '✓'], ['warn', '!']].map(([c, m], i) =>
        <span key={i} className="rep-assess-row">
          <span className={`rep-check ${c}`} style={{ animationDelay: `${0.3 + i * 0.15}s` }}>{m}</span><i /></span>)}
    </div></div>;
}

export function Reports({ go, params }: Any) {
  go = go || noNav; params = params || {};
  const emps = useFetch(() => get('/employees').catch(() => []));
  const [empId, setEmpId] = useState(params.empId ? String(params.empId) : '');
  useEffect(() => { if (params.empId) setEmpId(String(params.empId)); }, [params.empId]);
  useEffect(() => { if (params.section) scrollFlash(`rep-${params.section}`); }, [params.section]);
  const [busy, setBusy] = useState('');
  const dl = async (type: string, format: string) => {
    setBusy(type + format);
    try {
      await download(`/reports/${type}?format=${format}${type === 'employee' && empId ? `&employee_id=${empId}` : ''}`,
        `${type}-report.${format}`);
      toast('Report downloading');
    } catch (e) { errToast(e); } finally { setBusy(''); }
  };
  return <div className="rep-page">
    <Hero p="rep" art={<ReportsArt />}
      title={<>Rep<span className="rep-grad">orts</span></>}
      sub="Download a snapshot to share with leadership — as a spreadsheet (CSV) or a printable PDF." />
    <div className="rep-grid">
      {REPORT_DEFS.map((r, i) => <article key={r.type} id={`rep-${r.type}`}
        className={`rep-card rep-tint-${r.tone} sg-clickable`}
        style={{ animationDelay: `${0.08 + i * 0.08}s` }}
        {...clickProps(() => r.type === 'employee'
          ? go('People', empId ? { empId: Number(empId) } : {})
          : go(r.dest), `Go to ${r.dest} — where the ${r.t} report data comes from`)}>
        <div className="rep-head">
          <span className={`rep-chipicon rep-t-${r.tone}`}>{r.icon}</span>
          <div><h3>{r.t}</h3><p>{r.s}</p></div>
        </div>
        <div className="rep-artbox"><ReportArt kind={r.art} emps={emps.data} /></div>
        {r.type === 'employee' && <select className="rep-select" value={empId} onClick={stop} onKeyDown={stop}
          onChange={e => setEmpId(e.target.value)} aria-label="Choose a person">
          <option value="">Choose a person…</option>
          {asList(emps.data).map((e: Any) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
        </select>}
        <div className="rep-actions">
          <button className="rep-btn" disabled={(r.type === 'employee' && !empId) || !!busy} onKeyDown={stop}
            onClick={e => { stop(e); dl(r.type, 'csv'); }}>{busy === r.type + 'csv' ? <span className="rep-spin" /> : I.sheet}Spreadsheet</button>
          <button className="rep-btn" disabled={(r.type === 'employee' && !empId) || !!busy} onKeyDown={stop}
            onClick={e => { stop(e); dl(r.type, 'pdf'); }}>{busy === r.type + 'pdf' ? <span className="rep-spin" /> : I.doc}PDF</button>
        </div>
      </article>)}
    </div>
  </div>;
}

/* ---------------- Integrations ---------------- */
function IntegrationsArt() {
  const tile = (x: number, y: number, inner: Any, delay: string) =>
    <g transform={`translate(${x} ${y})`}><g style={{ animation: `repBob 5s ease-in-out ${delay} infinite` }}>
      <rect x="4" y="10" width="86" height="66" rx="16" fill="#c4b5fd" opacity=".5" />
      <rect width="86" height="66" rx="16" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />{inner}</g></g>;
  return <svg className="int-art" viewBox="0 0 520 230" aria-hidden>
    <Waves id="intGrad" />
    {tile(300, 18, <text x="43" y="47" textAnchor="middle" fontSize="34" fontWeight="800" fill="#4285f4">G</text>, '0s')}
    {tile(398, 40, <g><rect x="24" y="14" width="38" height="38" rx="7" fill="#22c55e" />
      <path d="M24 27h38M24 40h38M37 14v38M50 14v38" stroke="#fff" strokeWidth="2.6" /></g>, '.7s')}
    {tile(272, 96, <g><rect x="22" y="12" width="42" height="42" rx="8" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      <rect x="22" y="12" width="42" height="13" rx="6" fill="#3b82f6" />
      <text x="43" y="47" textAnchor="middle" fontSize="19" fontWeight="800" fill="#241055">31</text></g>, '1.3s')}
    {tile(374, 118, <SlackMark x={43} y={33} s={1.15} />, '1.9s')}
    <path d="M478 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="#a855f7" />
    <path d="M262 60l1.6 4 4 1.6-4 1.6L262 71l-1.6-3.8-4-1.6 4-1.6Z" fill="#fbbf24" />
  </svg>;
}
/* Simple geometric marks (not hotlinked brand assets) */
function SlackMark({ x, y, s = 1 }: Any) {
  const seg = (dx: number, dy: number, rot: number, c: string) =>
    <g transform={`translate(${dx} ${dy}) rotate(${rot})`}>
      <rect x="-4" y="-15" width="8" height="19" rx="4" fill={c} /><circle cx="0" cy="9" r="4.4" fill={c} /></g>;
  return <g transform={`translate(${x} ${y}) scale(${s})`}>
    {seg(0, -6, 0, '#36c5f0')}{seg(6, 0, 90, '#2eb67d')}{seg(0, 6, 180, '#ecb22e')}{seg(-6, 0, 270, '#e01e5a')}</g>;
}
function IntegrationLogo({ name }: Any) {
  const n = String(name || '');
  if (n.includes('drive')) return <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden>
    <path d="M11 4h8l8 14h-8Z" fill="#fbbf24" /><path d="M11 4 3 18l4 7 8-14Z" fill="#22c55e" />
    <path d="M7 25h16l4-7H11Z" fill="#3b82f6" /></svg>;
  if (n.includes('sheet')) return <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
    <rect x="3" y="2" width="22" height="24" rx="4" fill="#22c55e" />
    <path d="M3 10h22M3 18h22M10.5 2v24M18 2v24" stroke="#fff" strokeWidth="2" /></svg>;
  if (n.includes('calendar')) return <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
    <rect x="2.5" y="4" width="23" height="22" rx="4" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
    <rect x="2.5" y="4" width="23" height="7" rx="3.5" fill="#3b82f6" />
    <text x="14" y="23.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#241055">31</text></svg>;
  if (n.includes('slack')) return <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden><SlackMark x={15} y={15} s={0.82} /></svg>;
  return <span style={{ color: '#7c3aed', display: 'flex' }}>{I.plug}</span>;
}
function IntegrationSideArt({ name }: Any) {
  const n = String(name || '');
  if (n.includes('drive')) return <svg className="int-side-art" viewBox="0 0 104 96" aria-hidden>
    <rect x="30" y="6" width="52" height="62" rx="7" fill="#fff" stroke="#ddd6fe" strokeWidth="2" transform="rotate(5 56 37)" />
    <path d="M8 84V40a8 8 0 0 1 8-8h22l8 10h42a8 8 0 0 1 8 8v34Z" fill="url(#intGrad)" opacity=".92" />
    <g transform="translate(52 64) scale(.85)"><path d="M-4-12h8l8 14h-8Z" fill="#fbbf24" />
      <path d="M-4-12l-8 14 4 7 8-14Z" fill="#22c55e" /><path d="M-8 9h16l4-7H0Z" fill="#60a5fa" /></g></svg>;
  if (n.includes('sheet')) return <svg className="int-side-art" viewBox="0 0 104 96" aria-hidden>
    <g transform="rotate(-5 52 48)"><rect x="22" y="8" width="62" height="78" rx="10" fill="#fff" stroke="#bbf7d0" strokeWidth="2" />
      <rect x="22" y="8" width="62" height="20" rx="10" fill="#22c55e" />
      <path d="M22 44h62M22 60h62M42 28v58M63 28v58" stroke="#bbf7d0" strokeWidth="3" /></g></svg>;
  if (n.includes('calendar')) return <svg className="int-side-art" viewBox="0 0 104 96" aria-hidden>
    <g transform="rotate(-4 52 48)"><rect x="20" y="16" width="64" height="68" rx="12" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      <rect x="20" y="16" width="64" height="20" rx="10" fill="#a855f7" />
      <circle cx="36" cy="14" r="6" fill="none" stroke="#7c3aed" strokeWidth="4" />
      <circle cx="68" cy="14" r="6" fill="none" stroke="#7c3aed" strokeWidth="4" />
      <text x="52" y="72" textAnchor="middle" fontSize="27" fontWeight="800" fill="#241055">31</text></g></svg>;
  if (n.includes('slack')) return <svg className="int-side-art" viewBox="0 0 104 96" aria-hidden>
    <g transform="rotate(6 52 48)"><rect x="16" y="14" width="72" height="66" rx="17" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      <SlackMark x={52} y={47} s={1.25} /></g>
    <path d="M8 16l4 7M16 8l2 8" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" /></svg>;
  return null;
}
const toolIcon = (name: string) =>
  /search/.test(name) ? I.search : /retrieve|import|export/.test(name) && /framework|records|report/.test(name) ? I.code
  : /notification/.test(name) && /manager/.test(name) ? I.people : /notification/.test(name) ? I.bell
  : /event/.test(name) ? I.cal : /document|resource/.test(name) ? I.doc : I.grid;

export function Integrations({ go, params }: Any) {
  go = go || noNav; params = params || {};
  const list = useFetch(() => get('/integrations'));
  const execs = useFetch(() => get('/integrations/executions'));
  const [out, setOut] = useState<Any>({});
  const [busy, setBusy] = useState('');
  const [logTool, setLogTool] = useState(params.q || '');
  useEffect(() => {
    setLogTool(params.q || '');
    if (params.section) scrollFlash(params.section === 'log' ? 'int-log' : `int-card-${params.section}`, 450);
  }, [params.section, params.q]);
  const run = async (key: string, fn: () => Promise<Any>) => {
    setBusy(key); setOut((o: Any) => ({ ...o, [key]: 'Working…' }));
    try {
      const r = await fn();
      const body = r?.result ?? r;
      const text = body?.ok === false
        ? `⚠️ ${body.error || body.detail || 'The tool reported an error'}`
        : body?.detail && !body?.tools_discovered
          ? `${body.ok ? '✓ ' : ''}${body.detail}`
          : body?.tools_discovered
            ? `${body.ok ? '✓ ' : '⚠️ '}${body.detail || ''}${body.tools_discovered.length ? ` Tools found: ${body.tools_discovered.join(', ')}` : ''}`.trim()
            : JSON.stringify(body, null, 2);
      setOut((o: Any) => ({ ...o, [key]: text }));
      execs.reload();
    } catch (e: Any) { setOut((o: Any) => ({ ...o, [key]: `⚠️ ${e.message}` })); }
    finally { setBusy(''); }
  };
  const items = asList(list.data);
  return <div className="int-page">
    <Hero p="int" art={<IntegrationsArt />}
      title={<>Integr<span className="int-grad">ations</span></>}
      sub="Connect SkillGap AI to the tools your team already uses. Anything not set up yet is clearly marked — nothing pretends to work." />
    {list.error && <div className="int-error" role="alert"><span>⚠️ {list.error}</span>
      <button onClick={list.reload}>Try again</button></div>}
    {list.loading ? <div className="int-card int-loading"><span className="int-spin" />Checking integrations…</div>
    : items.length ? <div className="int-grid">
      {items.map((it: Any, idx: number) => {
        const connected = it.status === 'connected';
        return <article key={it.name} id={`int-card-${it.name}`} className="int-card sg-clickable"
          style={{ animationDelay: `${0.08 + idx * 0.09}s` }}
          {...clickProps(() => scrollFlash((it.tools || []).length ? `int-tools-${it.name}` : 'int-log', 60),
            `See the ${it.label || it.name} tools and activity`)}>
          <IntegrationSideArt name={it.name} />
          <div className="int-head">
            <span className="int-logo"><IntegrationLogo name={it.name} /></span>
            <h3>{it.label || it.name}</h3>
            <span className={`int-status ${connected ? 'on' : ''}`}><i />{connected ? 'Connected' : 'Not set up'}</span>
          </div>
          {!connected && !!it.env_vars?.length && <>
            <p className="int-connect">To connect, your admin adds these settings on the server:</p>
            <div className="int-env">{it.env_vars.map((v: string) =>
              <code key={v} className="sg-clickable"
                {...innerClick(() => go('How It Works', { section: 'integrations' }),
                  `How integrations and ${v} setup work`)}>{v}</code>)}</div></>}
          {connected && <p className="int-connect">Connected and ready — the tools below run for real.</p>}
          <button className="int-btn int-btn-outline int-test" disabled={busy === it.name + ':test'} onKeyDown={stop}
            onClick={e => { stop(e); run(it.name + ':test', () => post(`/integrations/${it.name}/test`)); }}>
            {busy === it.name + ':test' ? <span className="int-spin" /> : I.play}Test connection</button>
          {out[it.name + ':test'] && <pre className="int-out sg-clickable"
            {...innerClick(() => { setLogTool(''); scrollFlash('int-log', 60); },
              'See this test in the execution log')}>{out[it.name + ':test']}</pre>}
          <ul className="int-tools" id={`int-tools-${it.name}`}>
            {(it.tools || []).map((t: Any, j: number) => <li key={t.name}>
              <div className="int-tool sg-clickable" style={{ animationDelay: `${0.15 + j * 0.07}s` }}
                {...innerClick(() => { setLogTool(t.name); scrollFlash('int-log', 60); },
                  `See ${t.name} calls in the execution log`)}>
                <span className="int-tool-icon">{toolIcon(t.name)}</span>
                <span className="int-tool-main"><b>{t.name}</b><small>{t.description}</small></span>
                <button className="int-try" disabled={busy === `${it.name}:${t.name}`} onKeyDown={stop}
                  onClick={e => { stop(e); run(`${it.name}:${t.name}`, () => post(`/integrations/${it.name}/tools/${t.name}/call`, { arguments: {} })); }}>
                  {busy === `${it.name}:${t.name}` ? 'Working…' : <>Try it {I.arrow}</>}</button>
              </div>
              {out[`${it.name}:${t.name}`] && <pre className="int-out sg-clickable"
                {...innerClick(() => { setLogTool(t.name); scrollFlash('int-log', 60); },
                  `See ${t.name} in the execution log`)}>{out[`${it.name}:${t.name}`]}</pre>}
            </li>)}
          </ul>
        </article>;
      })}
    </div> : <div className="int-card int-empty sg-clickable"
      {...clickProps(() => go('How It Works', { section: 'integrations' }),
        'How integrations work')}>No integrations were returned by the server.</div>}
    <section className="int-card int-log sg-clickable" id="int-log" style={{ animationDelay: '.4s' }}
      {...clickProps(() => go('Agent Activity', { section: 'runs' }), 'Go to Agent Activity')}>
      <div className="int-log-head"><span className="int-chipicon int-t-purple" style={{ width: 44, height: 44 }}>{I.bars}</span>
        <h3>Recent Integration Activity{logTool ? ` · ${logTool}` : ''}</h3>
        {logTool && <button className="int-try" onKeyDown={stop}
          onClick={e => { stop(e); setLogTool(''); }}>Show all</button>}</div>
      {execs.error ? <p className="int-empty" role="alert">⚠️ Could not load integration activity: {execs.error}</p>
      : asList(execs.data).filter((x: Any) => !logTool || x.tool === logTool).length ? <ul>
        {asList(execs.data).filter((x: Any) => !logTool || x.tool === logTool).map((x: Any, i: number) =>
          <li key={i} className="sg-clickable"
            {...innerClick(() => go('Agent Activity', { section: 'runs' }),
              `Go to Agent Activity — ${x.integration} ${x.tool}`)}>
          <span className="int-log-main"><b>{x.integration}</b> · {x.tool}
            {x.detail ? <small>{x.detail}</small> : null}</span>
          <span className={`int-badge ${/ok|success|done/i.test(String(x.status)) ? 'ok' : ''}`}>{x.status}</span>
          <time>{fmtDate(x.created_at)}</time></li>)}
      </ul> : <p className="int-empty">{logTool
        ? `No logged calls for ${logTool} yet — use its Try it button above and the call will appear here.`
        : 'No integration activity yet — test a connection or try a tool above, and every call will be logged here honestly.'}</p>}
    </section>
  </div>;
}

/* ---------------- How It Works ---------------- */
function HowArt() {
  return <svg className="how-art" viewBox="0 0 520 230" aria-hidden>
    <Waves id="howGrad" />
    <g transform="translate(392 34) rotate(3)"><g style={{ animation: 'repBob 6s ease-in-out .6s infinite' }}>
      <rect width="104" height="138" rx="16" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      {[22, 62, 102].map(y => <g key={y}>
        <rect x="14" y={y} width="24" height="24" rx="7" fill="#22c55e" />
        <path d={`M20 ${y + 12}l4.5 4.5L32 ${y + 7}`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="47" y={y + 3} width="44" height="7" rx="3.5" fill="#ddd6fe" />
        <rect x="47" y={y + 15} width="32" height="7" rx="3.5" fill="#ede9fe" /></g>)}
    </g></g>
    <Robot x={318} y={92} s={0.92} />
    <path d="M252 34v16M240 42l12 8M264 42l-12 8" stroke="#fbbf24" strokeWidth="4" strokeLinecap="round" />
  </svg>;
}

export function HowItWorks({ go, params }: Any) {
  go = go || noNav; params = params || {};
  useEffect(() => { if (params.section) scrollFlash(`how-${params.section}`, 450); }, [params.section]);
  const flow: Any[] = [
    [I.layers, 'Skill Level', '(1 Beginner – 5 Expert)', 'how-p-blue', 'Skills Library', {}],
    [I.scale, 'Weight', '(importance for the role)', 'how-p-purple', 'Role Requirements', {}],
    [I.flag, 'Must-Have', '(optional)', 'how-p-amber', 'Role Requirements', {}],
    [I.target, 'Threshold', '(minimum acceptable level)', 'how-p-sky', 'Role Requirements', {}],
    [I.bars, 'Readiness Score', '', 'how-p-green', 'Skill Gaps', {}],
  ];
  const extra: Any[] = [
    [I.robot, 'purple', 'The Assistant (Agent Workflow)',
      '“Run full check” executes a multi-agent workflow: a document agent parses uploads into searchable chunks, an extraction agent proposes skills (LLM when configured, otherwise a clearly labelled local keyword engine), a gap agent scores against the role, and a learning agent drafts a phased plan. The workflow pauses at a human-in-the-loop checkpoint: an HR reviewer approves which extracted skills to accept before scoring continues. Every step, its status and detail are recorded under Agent Activity.', 'agents', 'Agent Activity', { section: 'runs' }],
    [I.checkCircle, 'green', 'Assessments',
      'Multiple-choice questions are auto-marked against the correct option. Scenario questions are marked against a rubric; when the system cannot mark confidently, the attempt is flagged “needs human review” instead of inventing a score.', 'assessments', 'Assessments', {}],
    [I.cap, 'blue', 'Training Plans',
      'Plans are generated from confirmed gaps, ordered by importance, in phases. Each item states its objective, a recommended resource, estimated duration, a practice assignment, completion criteria and how it will be assessed. Plans require HR approval; item progress is tracked as not started / in progress / completed.', 'training', 'Training Plans', {}],
    [I.plug, 'orange', 'Integrations & Honesty Labels',
      'External tools (for example HRIS, LMS, calendar or messaging connectors) are exposed as callable tools. Each integration shows Connected or Not set up, the server settings it needs, a connection test, and a log of executions. Unconfigured integrations never fake a successful result.', 'integrations', 'Integrations', {}],
    [I.lock, 'pink', 'Privacy & Control',
      'Access is role-based: admins and HR see the whole organisation, managers see their teams, and employees see only their own profile, plan and assessments. The backend enforces these rules on every request — hiding a button is never the only protection. Key actions are written to an audit log (Settings).', 'privacy', 'Settings', { section: 'audit' }],
  ];
  return <div className="how-page">
    <Hero p="how" art={<HowArt />}
      title={<>How It <span className="how-grad">Works</span></>}
      sub="The full explanation, including the technical details we keep off the other pages." />
    <div className="how-stack">
      <section className="how-card sg-clickable" id="how-short" style={{ animationDelay: '.08s' }}
        {...clickProps(() => go('Team Overview'), 'Go to Team Overview — see this in action')}>
        <div className="how-head">
          <span className="how-chipicon how-t-purple">{I.book}</span>
          <div><h3>The Short Version</h3>
            <p>You add people and say what each role needs. SkillGap AI reads resumes and documents, suggests
              skills with the exact evidence sentence, and waits for a human to confirm. Confirmed skills are
              compared with role requirements to produce a readiness score and a training plan.</p></div>
        </div>
      </section>

      <section className="how-card sg-clickable" id="how-score" style={{ animationDelay: '.16s' }}
        {...clickProps(() => go('Skill Gaps'), 'Go to Skill Gaps — real readiness scores')}>
        <div className="how-head">
          <span className="how-chipicon how-t-purple">{I.calc}</span>
          <div><h3>How a Readiness Score is Calculated</h3></div>
        </div>
        <div className="how-flow">
          {flow.map(([icon, t, s, cls, dest, destParams], i) => <span key={t} style={{ display: 'contents' }}>
            <div className={`how-pill ${cls} sg-clickable`} style={{ animationDelay: `${0.2 + i * 0.12}s` }}
              {...innerClick(() => go(dest, destParams), `Go to ${dest} — ${t}`)}>
              <span className="how-pill-icon">{icon}</span>
              <span><b>{t}</b>{s && <small>{s}</small>}</span></div>
            {i < flow.length - 1 && <span className="how-arrow" aria-hidden>→</span>}
          </span>)}
        </div>
        <div className="how-cols">
          <ul className="how-bullets">
            <li>Each required skill (competency) has a required level (1 Beginner – 5 Expert), an
              importance weight, an optional must-have (mandatory) flag and a minimum acceptable level.</li>
            <li>For every competency we compare the required level with the person’s confirmed
              (verified) level. Meeting or exceeding it earns full credit; partial credit is proportional to
              how close the confirmed level is. The alignment score is the weighted average across
              competencies, shown as a percentage.</li>
          </ul>
          <div className="how-traffic">
            <h4>Traffic Lights (Readiness Score)</h4>
            <div className="how-traffic-row sg-clickable"
              {...innerClick(() => go('People', { people: 'ready' }), 'See people who are ready for their role')}>
              <i style={{ background: '#22c55e' }} />
              <span className="how-range how-r-green">≥ 80%</span><span>Ready — meets requirements</span></div>
            <div className="how-traffic-row sg-clickable"
              {...innerClick(() => go('People', { people: 'small_gaps' }), 'See people with small gaps')}>
              <i style={{ background: '#f59e0b' }} />
              <span className="how-range how-r-amber">55% – 79%</span><span>Small gaps — some improvement needed</span></div>
            <div className="how-traffic-row sg-clickable"
              {...innerClick(() => go('People', { people: 'needs_training' }), 'See people who need training')}>
              <i style={{ background: '#ef4444' }} />
              <span className="how-range how-r-red">&lt; 55%</span><span>Needs training — significant gaps</span></div>
            <div className="how-traffic-row sg-clickable"
              {...innerClick(() => go('People', { people: 'unknown' }), 'See people with not enough information yet')}>
              <i style={{ background: 'var(--sg-track)' }} />
              <span className="how-range" style={{ background: 'var(--tint-grey-bg)', color: 'var(--tint-grey-fg)' }}>Unknown</span>
              <span>Not enough information yet</span></div>
          </div>
        </div>
        <div className="how-callout sg-clickable"
          {...innerClick(() => go('People', { people: 'pending' }),
            'See people whose skills are still unknown / waiting for review')}>
          <span className="how-callout-icon">i</span>
          <span>Crucially, <b>“unknown” is not “lacking”</b>: a skill with no evidence is reported as unknown and prompts an
            assessment, rather than silently scoring zero without explanation. Every gap line carries a
            plain-English explanation.</span>
        </div>
      </section>

      <section className="how-card sg-clickable" id="how-claimed" style={{ animationDelay: '.24s' }}
        {...clickProps(() => go('People', { people: 'pending' }),
          'Go to People — skills waiting for review')}>
        <div className="how-claimed">
          <div className="how-head">
            <span className="how-chipicon how-t-purple">{I.award}</span>
            <div><h3>Claimed vs Confirmed Skills</h3>
              <p>Skills extracted from a resume start as claimed, with a confidence value and the evidence
                quote they came from. They do not count toward readiness until an HR reviewer confirms
                them (optionally adjusting the level) or an assessment verifies them. Rejected skills are
                kept for audit but excluded from scoring.</p></div>
          </div>
          <div className="how-claimed-flow">
            <div className="how-state how-p-blue sg-clickable" style={{ animationDelay: '.3s' }}
              {...innerClick(() => go('People', { people: 'pending' }), 'See claimed skills waiting for review')}>
              <span className="how-state-icon">{I.doc}</span><b>Claimed</b>
              <small>From resume<br />(with evidence)</small></div>
            <span className="how-arrow" aria-hidden>→</span>
            <div className="how-state how-p-green sg-clickable" style={{ animationDelay: '.45s' }}
              {...innerClick(() => go('People', { people: 'ready' }), 'See people with confirmed skills who are ready')}>
              <span className="how-state-icon">{I.checkCircle}</span><b>Confirmed</b>
              <small>Verified by HR<br />(or by assessment)</small></div>
            <span className="how-arrow" aria-hidden>→</span>
            <div className="how-state how-p-pink sg-clickable" style={{ animationDelay: '.6s' }}
              {...innerClick(() => go('People', { people: 'pending' }), 'Go to People — review claimed skills')}>
              <span className="how-state-icon">{I.xCircle}</span><b>Rejected</b>
              <small>Excluded<br />from scoring</small></div>
          </div>
        </div>
      </section>

      <div className="how-grid2">
        {extra.map(([icon, tone, t, body, sec, dest, destParams], i) =>
          <section key={t} id={`how-${sec}`} className="how-card sg-clickable"
            style={{ animationDelay: `${0.3 + i * 0.08}s` }}
            {...clickProps(() => go(dest, destParams), `Go to ${dest} — ${t}`)}>
            <div className="how-head">
              <span className={`how-chipicon how-t-${tone}`}>{icon}</span>
              <div><h3 style={{ fontSize: 17 }}>{t}</h3><p>{body}</p></div>
            </div>
          </section>)}
      </div>
    </div>
  </div>;
}

/* ---------------- Settings ---------------- */
function SettingsArt() {
  return <svg className="set-art" viewBox="0 0 520 230" aria-hidden>
    <Waves id="setGrad" />
    <g transform="translate(322 30) rotate(-3)"><g style={{ animation: 'repBob 5.5s ease-in-out infinite' }}>
      <rect x="6" y="8" width="168" height="118" rx="14" fill="#c084fc" opacity=".45" />
      <rect width="168" height="118" rx="14" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
      <rect x="10" y="10" width="148" height="98" rx="9" fill="#f5f3ff" />
      <g transform="translate(58 54)"><g style={{ transformBox: 'fill-box', transformOrigin: 'center', animation: 'repSpin 14s linear infinite' }}>
        {[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
          <rect key={a} x="-6" y="-34" width="12" height="16" rx="4" fill="#8b5cf6" transform={`rotate(${a})`} />)}
        <circle r="24" fill="#a855f7" /><circle r="10" fill="#fff" /></g></g>
      <rect x="100" y="34" width="46" height="8" rx="4" fill="#c4b5fd" />
      <rect x="100" y="52" width="36" height="8" rx="4" fill="#ddd6fe" />
      <rect x="24" y="92" width="120" height="7" rx="3.5" fill="#e9e4fb" />
      <circle cx="62" cy="95.5" r="8" fill="#7c3aed" stroke="#fff" strokeWidth="2.5" />
      <path d="M-16 126h200l10 16a6 6 0 0 1-5 9H-21a6 6 0 0 1-5-9Z" fill="url(#setGrad)" />
    </g></g>
    <path d="M292 52l-9 12M306 38l-4 14" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
  </svg>;
}
const ROLE_TONES: Any = {
  super_admin: ['#ede9fe', '#6d28d9'], org_admin: ['#dbeafe', '#2563eb'],
  hr_manager: ['#f3e8ff', '#9333ea'], hr: ['#f3e8ff', '#9333ea'],
  department_manager: ['#e0f2fe', '#0284c7'], manager: ['#e0f2fe', '#0284c7'],
  employee: ['#dcfce7', '#15803d'],
};
const AVA_TONES = [['#ede9fe', '#7c3aed'], ['#dbeafe', '#2563eb'], ['#ffedd5', '#ea580c'],
  ['#dcfce7', '#16a34a'], ['#fce7f3', '#db2777'], ['#ccfbf1', '#0d9488']];
const roleChip = (role: string, go?: Any) => {
  const [bg, fg] = ROLE_TONES[role] || ['#f1efff', '#6d28d9'];
  if (!go) return <span className="set-rolechip" style={{ background: bg, color: fg }}>{role}</span>;
  return <span className="set-rolechip sg-clickable" style={{ background: bg, color: fg }}
    {...innerClick(() => go('How It Works', { section: 'privacy' }),
      `How the ${role} role and access control work`)}>{role}</span>;
};

export function Settings({ user, org, refreshOrg, go, params }: Any) {
  go = go || noNav; params = params || {};
  const members = useFetch(() => get('/organizations/members').catch(() => []));
  const invites = useFetch(() => get('/organizations/invitations').catch(() => []));
  const levels = useFetch(() => get('/proficiency-levels').catch(() => []));
  const audit = useFetch(() => get('/audit-logs').catch(() => null));
  const [orgName, setOrgName] = useState(org?.name || '');
  const [invite, setInvite] = useState(false);
  const [lastInvite, setLastInvite] = useState<Any>(null);
  const [lvlRows, setLvlRows] = useState<Any[] | null>(null);
  const [saving, setSaving] = useState('');
  useEffect(() => { if (org?.name && !orgName) setOrgName(org.name); }, [org?.name]); // eslint-disable-line
  useEffect(() => {
    if (!params.section) return;
    const t = setTimeout(() => {
      const id = `set-${params.section}`;
      scrollFlash(document.getElementById(id) ? id : 'set-organisation', 60);
    }, 450);
    return () => clearTimeout(t);
  }, [params.section]);
  const rows = lvlRows ?? asList(levels.data);
  const isAdmin = ['super_admin', 'org_admin'].includes(user?.role);
  return <div className="set-page">
    <Hero p="set" art={<SettingsArt />}
      title={<>Sett<span className="set-grad">ings</span></>}
      sub="Your organisation, who can sign in, and what each skill level means." />
    <div className="set-stack">
      <section className="set-card" id="set-organisation" style={{ animationDelay: '.08s' }}>
        <div className="set-org">
          <div className="set-org-main sg-clickable"
            {...clickProps(() => scrollFlash('set-organisation', 60), 'Organisation settings')}>
            <span className="set-chipicon set-t-purple">{I.building}</span>
            <div><h3>Organisation</h3><p>Your company and your role in it.</p></div>
          </div>
          <form className="set-org-form" onSubmit={async e => {
            e.preventDefault();
            if (!orgName.trim()) { toast('Organisation name cannot be blank', 'err'); return; }
            setSaving('org');
            try { await patch('/organizations/me', { name: orgName.trim() }); toast('Organisation name saved'); refreshOrg(); }
            catch (err) { errToast(err); } finally { setSaving(''); }
          }}>
            <div className="set-org-row">
              <input className="set-input" value={orgName} onChange={e => setOrgName(e.target.value)}
                onClick={stop} onKeyDown={stop} disabled={!isAdmin}
                aria-label="Organisation name" placeholder="Organisation name" />
              <button className="set-btn set-btn-grad" type="submit" disabled={saving === 'org' || !isAdmin}
                onClick={stop} onKeyDown={stop}>
                {saving === 'org' ? <span className="set-spin" /> : null}Save</button>
            </div>
            {!isAdmin && <p className="set-signed">Only an organisation admin can rename the organisation.</p>}
            <p className="set-signed">You are signed in as {user?.name} ({user?.email}) · role: {roleChip(user?.role, go)}</p>
          </form>
        </div>
      </section>

      <section className="set-card" id="set-users" style={{ animationDelay: '.16s' }}>
        <div className="set-head sg-clickable"
          {...clickProps(() => scrollFlash('set-users', 60), 'People who can sign in')}>
          <span className="set-chipicon set-t-purple">{I.people}</span>
          <div><h3>People Who Can Sign In</h3><p>Manage users and their access roles.</p></div>
          {isAdmin && <button className="set-btn set-btn-grad" onKeyDown={stop}
            onClick={e => { stop(e); setInvite(true); }}>+ Invite Someone</button>}
        </div>
        {!isAdmin && <p className="set-empty">Only an organisation admin can invite people or see invitations sent.</p>}
        {members.loading ? <div className="set-loading"><span className="set-spin" />Loading people…</div>
        : asList(members.data).length ? <ul className="set-members">
          {asList(members.data).map((m: Any, i: number) => {
            const [bg, fg] = AVA_TONES[i % AVA_TONES.length];
            return <li key={m.id} className="set-member sg-clickable" style={{ animationDelay: `${i * 0.06}s` }}
              {...clickProps(() => go('People', { q: m.email || m.name }), `Find ${m.name} on the People page`)}>
              <span className="set-member-ava" style={{ background: bg, color: fg }}>{I.person}</span>
              <b>{m.name}</b><span className="set-email">{m.email}</span>{roleChip(m.role, go)}</li>;
          })}
        </ul> : <p className="set-empty sg-clickable"
          {...clickProps(() => go('People'), 'Go to People')}>No members listed yet.</p>}
        <div id="set-invitations" />
        {!!asList(invites.data).length && <div className="set-invites sg-clickable"
          {...clickProps(() => scrollFlash('set-invitations', 60), 'Invitations sent')}>
          <h4>Invitations sent</h4>
          <ul>{asList(invites.data).map((iv: Any, i: number) =>
            <li key={i} className="sg-clickable"
              {...innerClick(() => go('People', { q: iv.email }), `Find ${iv.email} on the People page`)}>
              {iv.email} · {iv.role} · {iv.status || 'pending'}</li>)}</ul>
        </div>}
        {lastInvite?.invite_link && <div className="set-invite-link">
          <span>Share this invite link:</span><code>{lastInvite.invite_link}</code>
            <button className="set-btn" onKeyDown={stop}
            onClick={async e => { stop(e);
              try { await navigator.clipboard.writeText(lastInvite.invite_link); toast('Link copied'); }
              catch { toast('Could not copy automatically — select the link and copy it manually', 'err'); } }}>Copy</button>
        </div>}
      </section>

      <section className="set-card" id="set-levels" style={{ animationDelay: '.24s' }}>
        <div className="set-head sg-clickable"
          {...clickProps(() => scrollFlash('set-levels', 60), 'What each skill level means')}>
          <span className="set-chipicon set-t-purple">{I.layers}</span>
          <div><h3>What Each Skill Level Means</h3><p>Edit the names and plain-words descriptions, then save.</p></div>
        </div>
        {levels.loading ? <div className="set-loading"><span className="set-spin" />Loading levels…</div>
        : rows.length ? <>
          <div className="set-levels">
            {rows.map((l: Any, i: number) => <div key={l.level ?? i} className="set-level"
              style={{ animationDelay: `${i * 0.07}s` }}>
              <span className="set-level-label sg-clickable"
                {...clickProps(() => go('Skills Library'), 'Go to Skills Library — skills at every level')}>
                {l.level}. {l.name || LEVELS[l.level]}</span>
              <input className="set-input set-level-name" value={l.name || ''} onClick={stop} onKeyDown={stop} disabled={!isAdmin}
                aria-label={`Name for level ${l.level}`}
                onChange={e => setLvlRows(rows.map((r, j) => j === i ? { ...r, name: e.target.value } : r))} />
              <input className="set-input" value={l.description || ''} onClick={stop} onKeyDown={stop} disabled={!isAdmin}
                placeholder="Plain-words description…" aria-label={`Description for level ${l.level}`}
                onChange={e => setLvlRows(rows.map((r, j) => j === i ? { ...r, description: e.target.value } : r))} />
            </div>)}
          </div>
          {!isAdmin && <p className="set-empty">Only an organisation admin can edit level descriptions.</p>}
          {isAdmin && <button className="set-btn set-btn-grad set-level-save" disabled={saving === 'levels'} onKeyDown={stop}
            onClick={async e => { stop(e);
              if (rows.some((r: Any) => !String(r.name || '').trim())) { toast('Every level needs a name', 'err'); return; }
              setSaving('levels');
              try { await put('/proficiency-levels', { levels: rows }); toast('Level descriptions saved'); }
              catch (e) { errToast(e); } finally { setSaving(''); }
            }}>{saving === 'levels' ? <span className="set-spin" /> : null}Save level descriptions</button>}
        </> : <p className="set-empty sg-clickable"
          {...clickProps(() => go('Skills Library'), 'Go to Skills Library')}>Levels not available.</p>}
      </section>

      {audit.data && <section className="set-card set-audit" id="set-audit" style={{ animationDelay: '.32s' }}>
        <div className="set-head sg-clickable"
          {...clickProps(() => scrollFlash('set-audit', 60), 'Audit log — who did what')}>
          <span className="set-chipicon set-t-blue">{I.shield}</span>
          <div><h3>Audit Log — Who Did What</h3><p>Key actions, recorded as they happen.</p></div>
        </div>
        {asList(audit.data).length ? <ul>
          {asList(audit.data).map((a: Any, i: number) =>
            <li key={i} className="sg-clickable"
              {...clickProps(() => go('People', { q: a.actor }), `Find ${a.actor} on the People page`)}>
              <span><b>{a.actor}</b> {a.action}{a.detail ? ` — ${a.detail}` : ''}</span>
              <time>{fmtDate(a.created_at)}</time></li>)}
        </ul> : <p className="set-empty">Nothing recorded yet.</p>}
      </section>}
    </div>
    {invite && <SimpleForm title="Invite someone" close={() => setInvite(false)}
      initial={{ role: 'hr_manager' }}
      fields={[['email', 'Email address *', 'email'],
        ['role', 'Role they will have', 'select', [
          ['org_admin', 'Organisation Admin'], ['hr_manager', 'HR Manager'],
          ['department_manager', 'Department Manager'], ['employee', 'Employee']]]]}
      submit={async (f: Any) => {
        const r = await post('/organizations/invitations', { email: f.email, role: f.role || 'hr_manager' });
        setLastInvite(r); toast('Invitation created — share the link below'); invites.reload();
      }} />}
  </div>;
}
