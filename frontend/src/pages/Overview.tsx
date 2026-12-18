import { useEffect, useMemo, useState } from 'react';
import { get, type Any } from '../api';
import { Loading, ErrorBox, useFetch, fmtDate, clickProps, stop, scrollFlash, type Go } from '../ui';
import './overview.css';

const P = '#7c3aed';
const ic = (d: Any, s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  people: ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>),
  check: ic(<><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></>),
  bars: ic(<path d="M5 20v-6M11 20V5M17 20v-9M3 20h18" />),
  hour: ic(<><path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9" /></>),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></>, 21),
  trend: ic(<><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>, 21),
  target: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 21),
  cloud: ic(<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 3.8 3.8 0 0 1 17.5 18Z" />, 20),
  db: ic(<><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" /></>, 20),
  spark: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9Z" /></svg>,
  shield: ic(<><path d="M12 3 5 5.5v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10v-5Z" /><path d="m9 11.5 2.2 2.2L15.5 9.5" /></>, 18),
};
const BAR_GRADS = [
  'linear-gradient(180deg,#c084fc,#e879f9)', 'linear-gradient(180deg,#38bdf8,#60a5fa)',
  'linear-gradient(180deg,#2dd4bf,#34d399)', 'linear-gradient(180deg,#fbbf24,#fb923c)',
  'linear-gradient(180deg,#818cf8,#a78bfa)', 'linear-gradient(180deg,#f472b6,#fb7185)'];
const PILL_BG = ['var(--tint-violet-bg)', 'var(--tint-blue-bg)', 'var(--tint-teal-bg)', 'var(--tint-amber-bg)', 'var(--tint-indigo-bg)', 'var(--tint-pink-bg)'];
const AVA_GRADS = ['linear-gradient(135deg,#8b5cf6,#d946ef)', 'linear-gradient(135deg,#0ea5e9,#6366f1)',
  'linear-gradient(135deg,#14b8a6,#22c55e)', 'linear-gradient(135deg,#f59e0b,#ef4444)', 'linear-gradient(135deg,#6366f1,#8b5cf6)'];
const initials = (n: string) => (n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
/* clickProps, but keyboard activation only when the card itself is focused */
const cp = (fn: () => void, label: string) => { const pr = clickProps(fn, label);
  return { ...pr, onKeyDown: (e: Any) => { if (e.target === e.currentTarget) pr.onKeyDown(e); } }; };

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

/* Recreated SVG illustration: people climbing a bar chart to a flag, skyline, orbit ring */
function HeroArt() {
  const person = (x: number, y: number, shirt: string, pants: string, flip = false) => (
    <g transform={`translate(${x} ${y}) ${flip ? 'scale(-1 1)' : ''}`}>
      <circle cx="0" cy="-34" r="7" fill="#f2c29b" /><path d="M-7 -36a7 7 0 0 1 14 0l-2-6h-10Z" fill="#2b2118" />
      <path d="M-2 -27 L3 -12 L-4 2" stroke={shirt} strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M3 -12 L14 -4 L13 9" stroke={pants} strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M-4 2 L-13 10 L-6 20" stroke={pants} strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M0 -24 L13 -18" stroke={shirt} strokeWidth="6.5" strokeLinecap="round" /></g>);
  return <svg className="ov-art" viewBox="0 0 560 250" aria-hidden>
    <defs>
      <linearGradient id="ovSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#dbeafe" stopOpacity=".0" />
        <stop offset="1" stopColor="#fde68a" stopOpacity=".16" /></linearGradient>
      <linearGradient id="ovBar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a78bfa" /><stop offset="1" stopColor="#6d28d9" /></linearGradient>
      <linearGradient id="ovBar2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#93c5fd" /><stop offset="1" stopColor="#6366f1" /></linearGradient>
    </defs>
    <rect x="60" y="0" width="500" height="250" fill="url(#ovSky)" />
    <g fill="#c7d2fe" opacity=".55">
      <rect x="430" y="70" width="34" height="160" rx="4" /><rect x="472" y="45" width="28" height="185" rx="4" />
      <rect x="508" y="90" width="38" height="140" rx="4" /><rect x="395" y="105" width="26" height="125" rx="4" /></g>
    <ellipse cx="330" cy="205" rx="215" ry="42" fill="none" stroke="#c084fc" strokeWidth="2.5" opacity=".65"
      transform="rotate(-9 330 205)" />
    <ellipse cx="330" cy="205" rx="215" ry="42" fill="none" stroke="#f0abfc" strokeWidth="1.4" opacity=".5"
      transform="rotate(-9 330 205)" strokeDasharray="4 9" />
    {[[150, 196, 54], [205, 172, 78], [260, 146, 104], [318, 118, 132], [378, 84, 166]].map(([x, y, h], i) =>
      <rect key={i} x={x} y={y} width="46" height={h} rx="7" fill={i % 2 ? 'url(#ovBar)' : 'url(#ovBar2)'} opacity={0.82 + i * 0.045} />)}
    <g><rect x="418" y="18" width="4" height="72" rx="2" fill="#4c1d95" />
      <path d="M422 20 L466 30 L422 44Z" fill="#a855f7" /></g>
    {person(196, 168, '#3b82f6', '#334155')}
    {person(312, 112, '#7c3aed', '#1e1b4b')}
    {person(404, 76, '#f59e0b', '#292524')}
    <g aria-hidden><path d="M452 250 C 478 214, 516 208, 560 226 L560 250Z" fill="#7fae7a" opacity=".38" />
      <path d="M492 250 C 512 224, 540 220, 560 232 L560 250Z" fill="#5f9271" opacity=".45" />
      <g fill="#6d9e72" opacity=".55"><ellipse cx="534" cy="216" rx="17" ry="8" transform="rotate(-28 534 216)" />
      <ellipse cx="548" cy="230" rx="14" ry="7" transform="rotate(-14 548 230)" />
      <ellipse cx="518" cy="228" rx="12" ry="6" transform="rotate(-38 518 228)" /></g></g>
  </svg>;
}

export default function Overview({ go, params }: { go: Go; params?: Any }) {
  useEffect(() => { if (params?.section) scrollFlash('ov-' + params.section, 450); }, [params]);
  const ov = useFetch(() => get('/dashboard/overview'));
  const trends = useFetch(() => get('/dashboard/trends'));
  const [deptMode, setDeptMode] = useState<'pct' | 'people'>('pct');
  const [range, setRange] = useState('3');
  const d: Any = ov.data || {};
  const total = d.total_employees ?? 0, ready = d.ready_count ?? 0;
  const avg = d.avg_alignment != null ? Math.round(d.avg_alignment) : 0;
  const pending = d.pending_reviews ?? 0;
  const readyPct = total ? Math.round((ready / total) * 100) : 0;
  const cTotal = useCountUp(total), cReady = useCountUp(ready), cAvg = useCountUp(avg), cPending = useCountUp(pending);

  const points: Any[] = useMemo(() => {
    const all = trends.data?.points || [];
    if (range === 'all') return all;
    const cutoff = Date.now() - Number(range) * 30.44 * 864e5;
    const f = all.filter((p: Any) => new Date(p.date).getTime() >= cutoff);
    return f.length ? f : all.slice(-1);
  }, [trends.data, range]);
  const delta = points.length > 1 ? Math.round(points[points.length - 1].avg_alignment - points[0].avg_alignment) : null;

  const depts: Any[] = d.department_readiness || [];
  const maxPeople = Math.max(1, ...depts.map((x: Any) => x.employees));
  const gaps: Any[] = (d.critical_gaps || []).slice(0, 3);
  const needs: Any[] = d.needs_assessment || [];
  const gapIcon = (name: string) => /cloud|aws|azure|gcp/i.test(name) ? I.cloud
    : /data|sql|etl|spark|warehouse/i.test(name) ? I.db : I.spark;
  const gapBg = ['var(--tint-blush-bg)', 'var(--tint-sky-bg)', 'var(--tint-soft-bg)'];
  const gapFg = ['var(--tint-rose-fg)', 'var(--tint-blue-fg)', 'var(--tint-purple-fg)'];

  const line = useMemo(() => {
    if (!points.length) return null;
    const W = 560, H = 215, padL = 38, padB = 26, padT = 16;
    const xs = points.map((_: Any, i: number) => padL + (points.length === 1 ? (W - padL - 14) / 2
      : (i / (points.length - 1)) * (W - padL - 14)));
    const ys = points.map((p: Any) => padT + (1 - Math.min(100, p.avg_alignment) / 100) * (H - padT - padB));
    const path = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
    return { W, H, xs, ys, path, area: `${path} L${xs[xs.length - 1]} ${H - padB} L${xs[0]} ${H - padB} Z` };
  }, [points]);

  const steps: [Any, string, string, Any?][] = [
    [I.people, 'Add People', 'People', { people: 'all' }], [I.layers, 'Set Role Needs', 'Role Requirements'],
    [I.shield, 'Review Evidence', 'People', { people: 'pending' }], [I.bars, 'Close Gaps', 'Training Plans']];
  const activityDest = (label: string): [string, Any] => {
    const t = (label || '').toLowerCase();
    if (/assessment|quiz|test/.test(t)) return ['Assessments', {}];
    if (/plan|training|learning|course/.test(t)) return ['Training Plans', {}];
    if (/role|requirement/.test(t)) return ['Role Requirements', {}];
    if (/integration|slack|google|sync|import/.test(t)) return ['Integrations', {}];
    if (/report|export/.test(t)) return ['Reports', {}];
    if (/skill|review|evidence|confirm|reject|pending/.test(t)) return ['People', { people: 'pending' }];
    if (/employee|people|person|resume|document|profile|gap|readiness/.test(t)) return ['People', { people: 'all' }];
    return ['Agent Activity', {}];
  };

  return <div className="ov">
    <div className="ov-hero">
      <HeroArt />
      <h1>Team <span className="grad">Overview</span></h1>
      <p>See who is ready for their role, where the biggest skill gaps are,<br />and what needs your attention.</p>
      <div className="ov-steps">
        {steps.map(([icon, label, page, prm], i) => <span key={label} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
          <button className={`ov-step ${i === 0 ? 'first' : ''}`} style={{ animationDelay: `${i * 1.2}s` }}
            onClick={() => go(page, prm)}>{icon}{label}</button>
          {i < steps.length - 1 && <span className="ov-arrow" aria-hidden>→</span>}</span>)}
      </div>
    </div>

    <ErrorBox error={ov.error} retry={ov.reload} />
    {ov.loading ? <Loading /> : <>
      <div className="ov-grid4">
        <div className="ov-card ov-stat ov-tint-blue sg-clickable" style={{ animationDelay: '.05s' }} {...cp(() => go('People', { people: 'all' }), 'Go to People')}>
          <div className="row"><span className="ov-chip blue">{I.people}</span><h3>People</h3></div>
          <div className="ov-num">{cTotal}</div><p className="ov-sub">in your organisation</p>
          <svg className="ov-silhouette" width="110" height="72" viewBox="0 0 110 72" aria-hidden fill="#93c5fd">
            <circle cx="38" cy="26" r="15" opacity=".55" /><path d="M8 72c3-20 16-29 30-29s27 9 30 29Z" opacity=".55" />
            <circle cx="76" cy="20" r="12" opacity=".4" /><path d="M52 72c2-16 12-24 24-24s22 8 24 24Z" opacity=".4" /></svg>
        </div>
        <div className="ov-card ov-stat ov-tint-green sg-clickable" style={{ animationDelay: '.13s' }} {...cp(() => go('People', { people: 'ready' }), 'Go to People who are ready')}>
          <div className="row"><span className="ov-chip green">{I.check}</span><h3>Ready for their role</h3>
            <span className="ov-ring"><svg width="74" height="74" viewBox="0 0 74 74">
              <circle className="track" cx="37" cy="37" r="31" fill="none" strokeWidth="8" />
              <circle className="val" cx="37" cy="37" r="31" fill="none" strokeWidth="8"
                strokeDasharray={2 * Math.PI * 31} strokeDashoffset={2 * Math.PI * 31 * (1 - readyPct / 100)} /></svg>
              <b>{readyPct}%</b></span></div>
          <div className="ov-num" style={{ marginTop: -16 }}>{cReady}</div>
          <p className="ov-sub">meeting role requirements</p>
        </div>
        <div className="ov-card ov-stat sg-clickable" style={{ animationDelay: '.21s' }} {...cp(() => go('Skill Gaps'), 'Go to Skill Gaps')}>
          <div className="row"><span className="ov-chip purple">{I.bars}</span><h3>Average readiness</h3></div>
          <div className="ov-num">{cAvg}%{delta != null && delta !== 0 &&
            <span className={`ov-delta ${delta < 0 ? 'down' : ''}`}>{delta > 0 ? '↑' : '↓'} {delta > 0 ? '+' : ''}{delta}%</span>}</div>
          <p className="ov-sub">across everyone in the organisation</p>
        </div>
        <div className="ov-card ov-stat ov-tint-orange sg-clickable" style={{ animationDelay: '.29s' }} {...cp(() => go('People', { people: 'pending' }), 'Go to People waiting for review')}>
          <div className="row"><span className="ov-chip orange">{I.hour}</span><h3>Waiting for your review</h3></div>
          <div className="ov-num">{cPending}</div><p className="ov-sub">skills to confirm or reject</p>
        </div>
      </div>

      <div className="ov-grid2">
        <div className="ov-card sg-clickable" id="ov-departments" style={{ animationDelay: '.37s' }} {...cp(() => go('Skill Gaps'), 'Go to Skill Gaps by department')}>
          <div className="ov-cardhead"><span style={{ color: P }}>{I.layers}</span><h3>Readiness by Department</h3>
            <span className="sp ov-toggle">
              <button className={deptMode === 'pct' ? 'on' : ''} onClick={e => { stop(e); setDeptMode('pct'); }}>% Readiness</button>
              <button className={deptMode === 'people' ? 'on' : ''} onClick={e => { stop(e); setDeptMode('people'); }}>People</button>
            </span></div>
          {depts.length ? <>
            <div className="ov-bars">
              <div className="ov-yaxis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0%</span></div>
              {depts.map((x: Any, i: number) => {
                const pct = deptMode === 'pct' ? x.avg_alignment : (x.employees / maxPeople) * 100;
                const deptName = x.department || 'No department';
                const deptDest = () => x.department ? go('Skill Gaps', { dept: x.department }) : go('People', { people: 'all' });
                return <div className="ov-barcol sg-clickable" key={deptName}
                  {...cp(deptDest, x.department ? `Go to Skill Gaps for ${x.department}` : 'Go to People — some have no department set')}
                  onClick={e => { stop(e); deptDest(); }}>
                  <div className="ov-bar" style={{ height: `${Math.max(4, pct * 0.82)}%`, background: BAR_GRADS[i % 6], animationDelay: `${i * 0.14}s` }}>
                    <span className="ov-pill" style={{ background: PILL_BG[i % 6], color: 'var(--sg-text)' }}>
                      {deptMode === 'pct' ? `${Math.round(x.avg_alignment)}%` : `${x.employees} ${x.employees === 1 ? 'person' : 'people'}`}</span>
                  </div></div>; })}
            </div>
            <div style={{ display: 'flex', gap: '8%', padding: '0 4%' }}>
              {depts.map((x: Any) => <div className="ov-barlabel sg-clickable" key={x.department || 'none'} style={{ flex: 1 }}
                {...cp(() => x.department ? go('Skill Gaps', { dept: x.department }) : go('People', { people: 'all' }),
                  x.department ? `Go to Skill Gaps for ${x.department}` : 'Go to People — some have no department set')}
                onClick={e => { stop(e); x.department ? go('Skill Gaps', { dept: x.department }) : go('People', { people: 'all' }); }}>{x.department || 'No department'}</div>)}
            </div></> : <p className="ov-empty">Add people and check them against a role to see department readiness.</p>}
        </div>

        <div className="ov-card sg-clickable" id="ov-trends" style={{ animationDelay: '.45s' }} {...cp(() => go('Skill Gaps', { section: 'trends' }), 'Go to Skill Gaps trends')}>
          <div className="ov-cardhead"><span style={{ color: P }}>{I.trend}</span><h3>Readiness Over Time</h3>
            <select className="sp ov-select" value={range} onClick={stop} onChange={e => setRange(e.target.value)} aria-label="Time range">
              <option value="3">Last 3 Months</option><option value="6">Last 6 Months</option>
              <option value="12">Last 12 Months</option><option value="all">All time</option></select></div>
          {trends.error ? <p className="ov-empty">Could not load the trend ({trends.error}). <button className="ov-viewall" onClick={e => { stop(e); trends.reload(); }}>Try again</button></p>
          : line ? <div className="ov-linewrap">
            <div className="ov-tip"><b>{Math.round(points[points.length - 1].avg_alignment)}%</b>
              {delta != null && delta !== 0 && <span>{delta > 0 ? '↑ +' : '↓ '}{delta}%</span>}</div>
            <svg viewBox={`0 0 ${line.W} ${line.H}`} width="100%" role="img" aria-label="Average readiness trend">
              <defs><linearGradient id="ovArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#a855f7" stopOpacity=".32" /><stop offset="1" stopColor="#a855f7" stopOpacity=".02" /></linearGradient></defs>
              {[0, 25, 50, 75, 100].map(v => { const y = 16 + (1 - v / 100) * (line.H - 42);
                return <g key={v}><line x1="38" x2={line.W - 8} y1={y} y2={y} stroke="#ece8fb" />
                  <text x="30" y={y + 4} textAnchor="end" fontSize="11" fill="#8b82b8">{v}%</text></g>; })}
              <path className="ov-area" d={line.area} fill="url(#ovArea)" />
              <path className="ov-line" d={line.path} fill="none" stroke="#7c3aed" strokeWidth="3" strokeLinecap="round" />
              {line.xs.map((x, i) => <circle key={i} cx={x} cy={line.ys[i]} r="5" fill="#fff" stroke="#7c3aed" strokeWidth="3" />)}
              {points.map((p: Any, i: number) => (points.length <= 8 || i % Math.ceil(points.length / 6) === 0) &&
                <text key={i} x={line.xs[i]} y={line.H - 6} textAnchor="middle" fontSize="11.5" fill="#5b5480">
                  {new Date(p.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</text>)}
            </svg>
            {points.length === 1 && <p className="ov-empty" style={{ paddingTop: 2 }}>
              One check recorded so far — re-check people over time and the trend line will grow.</p>}
          </div> : <p className="ov-empty">Not enough history yet — as you re-check people over time, progress appears here.</p>}
        </div>
      </div>

      <div className="ov-grid2">
        <div className="ov-card sg-clickable" id="ov-gaps" style={{ animationDelay: '.53s' }} {...cp(() => go('Skill Gaps'), 'Go to Skill Gaps')}>
          <div className="ov-cardhead"><span style={{ color: P }}>{I.target}</span><h3>Biggest Skill Gaps Right Now</h3>
            <button className="ov-viewall" onClick={e => { stop(e); go('Skill Gaps'); }}>View All <span aria-hidden>→</span></button></div>
          {gaps.length ? <div className="ov-gapchips">{gaps.map((g: Any, i: number) =>
            <button key={g.skill_name} className="ov-gapchip" style={{ background: gapBg[i % 3], animationDelay: `${i * 0.1}s` }}
              onClick={e => { stop(e); go('Skill Gaps', { skill: g.skill_name }); }}>
              <span style={{ color: gapFg[i % 3], display: 'flex' }}>{gapIcon(g.skill_name)}</span>{g.skill_name}
              <small>{g.employees_affected} of {g.total}</small></button>)}</div>
          : <p className="ov-empty">No critical gaps found 🎉 — or nobody has been checked against a role yet.</p>}
        </div>
        <div className="ov-card sg-clickable" id="ov-needs" style={{ animationDelay: '.61s' }} {...cp(() => go('People', { people: 'needs' }), 'Go to people we need more information about')}>
          <div className="ov-cardhead"><span style={{ color: '#2563eb' }}>{I.people}</span>
            <h3>People We Need More Information About</h3>
            <button className="ov-viewall" onClick={e => { stop(e); go('People', { people: 'needs' }); }}>View All <span aria-hidden>→</span></button></div>
          {needs.length ? <div className="ov-avatars">
            {needs.slice(0, 5).map((p: Any, i: number) =>
              <button key={p.id} className="a" title={`${p.full_name} — ${p.reason}`}
                style={{ background: AVA_GRADS[i % 5], animationDelay: `${i * 0.09}s` }}
                onClick={e => { stop(e); go('People', { empId: p.id }); }}>{initials(p.full_name)}</button>)}
            {needs.length > 5 && <button className="a more" title="See everyone waiting"
              onClick={e => { stop(e); go('People', { people: 'needs' }); }}>+{needs.length - 5}</button>}
          </div> : <p className="ov-empty">Everyone has enough information 🎉</p>}
        </div>
      </div>

      {!!d.recent_activity?.length && <div className="ov-card ov-activity sg-clickable" id="ov-activity" style={{ animationDelay: '.69s' }}
        {...cp(() => go('Agent Activity'), 'Go to Agent Activity')}>
        <div className="ov-cardhead"><span style={{ color: P }}>{I.trend}</span><h3>Recent Activity</h3></div>
        <ul>{d.recent_activity.map((a: Any, i: number) => { const [dest, prm] = activityDest(a.label);
          return <li key={i} className="sg-clickable" {...cp(() => go(dest, prm), `Go to ${dest}`)}
            onClick={e => { stop(e); go(dest, prm); }}>
            <span>{a.label}</span><span>{fmtDate(a.created_at)}</span></li>; })}</ul>
      </div>}
    </>}
  </div>;
}
