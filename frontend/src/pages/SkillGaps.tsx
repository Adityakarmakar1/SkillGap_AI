import { useEffect, useState } from 'react';
import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell } from 'recharts';
import { get, toast, errToast, type Any } from '../api';
import { useFetch, asList, LEVELS, clickProps, stop, scrollFlash } from '../ui';
import './skillgaps.css';

const ic = (d: Any, s = 22) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  people: ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>, 23),
  check: ic(<><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></>, 23),
  checkFill: <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" fill="#22c55e" />
    <path d="m8 12.5 2.7 2.7L16.5 9" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>,
  warnFill: <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden><path d="M12 3.5 22 20.5H2Z" fill="#f59e0b" />
    <path d="M12 9.5v5M12 17.6h.01" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>,
  xFill: <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="10" fill="#ef4444" />
    <path d="m8.8 8.8 6.4 6.4M15.2 8.8l-6.4 6.4" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></svg>,
  target: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 23),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /><path d="m3 17.5 9 5 9-5" opacity=".55" /></>, 22),
  bars: ic(<path d="M5 20v-6M11 20V5M17 20v-9M3 20h18" />, 22),
  download: ic(<><path d="M12 4v11m0 0 4.5-4.5M12 15 7.5 10.5M4 20h16" /></>, 16),
  code: ic(<path d="m8 7-5 5 5 5M16 7l5 5-5 5" />, 19),
  cube: ic(<><path d="m12 3 8.5 4.7v8.6L12 21l-8.5-4.7V7.7Z" /><path d="m3.5 7.7 8.5 4.7 8.5-4.7M12 12.4V21" /></>, 19),
  db: ic(<><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8" /><path d="M4.5 5.5v13c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-13M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8" /></>, 19),
  cloud: ic(<path d="M7 18a4.5 4.5 0 1 1 .8-8.9A5.5 5.5 0 0 1 18.5 11 3.8 3.8 0 0 1 17.5 18Z" />, 19),
  chat: ic(<path d="M21 12a8 8 0 0 1-8 8H4l-1 1V12a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z" />, 19),
  nodes: ic(<><rect x="9" y="3" width="6" height="5" rx="1.5" /><rect x="3" y="16" width="6" height="5" rx="1.5" /><rect x="15" y="16" width="6" height="5" rx="1.5" /><path d="M12 8v4m0 0H6v4m6-4h6v4" /></>, 19),
  chip: ic(<><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M10 7V4m4 3V4M10 20v-3m4 3v-3M7 10H4m3 4H4m16-4h-3m3 4h-3" /></>, 19),
  spark: <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9Z" /></svg>,
  brief: ic(<><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M9 7.5V6a3 3 0 0 1 3-3 3 3 0 0 1 3 3v1.5M3 13h18" /></>, 19),
};
function skillIcon(name: string) {
  const n = (name || '').toLowerCase();
  if (/agent|rag|llm|ai\b|machine|prompt/.test(n)) return /llm|api/.test(n) ? I.chip : I.spark;
  if (/cloud|aws|azure|gcp|kubernetes|docker/.test(n)) return I.cloud;
  if (/sql|postgres|mysql|database|warehouse|spark|etl|data/.test(n)) return /etl|pipeline/.test(n) ? I.nodes : I.db;
  if (/communicat|leadership|stakeholder|presentation/.test(n)) return I.chat;
  if (/python|java|javascript|typescript|react|node|code|programming/.test(n)) return I.code;
  return I.layers;
}
function colIcon(name: string, mode: string) {
  if (mode === 'role') return I.brief;
  const n = (name || '').toLowerCase();
  if (/eng|develop|software|tech/.test(n)) return I.code;
  if (/product|design|ux/.test(n)) return I.cube;
  if (/data|analytics|ml|ai\b/.test(n)) return I.db;
  return I.layers;
}
const COL_FG = ['var(--tint-purple-fg)', 'var(--tint-blue-fg)', 'var(--tint-teal-fg)', 'var(--tint-pink-fg)', 'var(--tint-amber-fg)', 'var(--tint-blue-fg)'];
/* clickProps, but keyboard activation only when the card itself is focused
   (Enter/Space on inner buttons/selects must not also trigger the card). */
const cp = (fn: () => void, label: string) => { const p = clickProps(fn, label);
  return { ...p, onKeyDown: (e: Any) => { if (e.target === e.currentTarget) p.onKeyDown(e); } }; };
const slug = (v: Any) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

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

/* Hero art: stacked glass cubes with orbit ring (reference) */
function HeroArt() {
  const cube = (cx: number, cy: number, s: number, top: string, left: string, right: string, op = 1) => (
    <g opacity={op}>
      <path d={`M${cx} ${cy - s} L${cx + s} ${cy - s / 2} L${cx} ${cy} L${cx - s} ${cy - s / 2}Z`} fill={top} />
      <path d={`M${cx - s} ${cy - s / 2} L${cx} ${cy} L${cx} ${cy + s} L${cx - s} ${cy + s / 2}Z`} fill={left} />
      <path d={`M${cx + s} ${cy - s / 2} L${cx} ${cy} L${cx} ${cy + s} L${cx + s} ${cy + s / 2}Z`} fill={right} />
    </g>);
  return <svg className="gap-art" viewBox="0 0 330 170" aria-hidden>
    <defs>
      <linearGradient id="gapCubeT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7dd3fc" /><stop offset="1" stopColor="#818cf8" /></linearGradient>
      <linearGradient id="gapCubeL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" /><stop offset="1" stopColor="#4338ca" /></linearGradient>
      <linearGradient id="gapCubeR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a855f7" /><stop offset="1" stopColor="#7c3aed" /></linearGradient>
    </defs>
    <ellipse cx="205" cy="128" rx="118" ry="34" fill="none" stroke="#c084fc" strokeWidth="2.5" opacity=".65" transform="rotate(-10 205 128)" />
    <ellipse cx="205" cy="128" rx="118" ry="34" fill="none" stroke="#f0abfc" strokeWidth="1.4" opacity=".5"
      transform="rotate(-10 205 128)" strokeDasharray="4 9" />
    {cube(205, 118, 52, '#c7d2fe', '#818cf8', '#a78bfa', .85)}
    {cube(205, 82, 46, 'url(#gapCubeT)', 'url(#gapCubeL)', 'url(#gapCubeR)', .95)}
    {cube(205, 50, 38, '#bae6fd', '#38bdf8', '#818cf8')}
    <g stroke="#fff" strokeWidth="3.4" strokeLinecap="round" opacity=".95">
      <path d="M192 38v9M205 32v15M218 26v21" /></g>
    <circle cx="96" cy="42" r="4" fill="#c084fc" /><circle cx="306" cy="66" r="5" fill="#a78bfa" opacity=".7" />
    <path d="M118 96l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#d946ef" opacity=".6" />
  </svg>;
}

export default function SkillGaps({ go, params }: Any) {
  const { data, loading, error, reload } = useFetch(() => get('/dashboard/skill-gaps'));
  const ov = useFetch(() => get('/dashboard/overview').catch(() => null));
  const [mode, setMode] = useState<'department' | 'role'>('department');
  const [roleHeat, setRoleHeat] = useState<Any[] | null>(null);
  const [roleBusy, setRoleBusy] = useState(false);
  const [roleFailed, setRoleFailed] = useState(0);

  const deptHeat: Any[] = data?.heatmap || [];
  const deptCells = deptHeat.map(h => ({ ...h, group: h.department }));
  const heat: Any[] = mode === 'role' && roleHeat ? roleHeat : deptCells;
  const cols = [...new Set(heat.map(h => h.group))];
  const skills = [...new Set(heat.map(h => h.skill_name))].sort();
  const cell = (s: string, g: string) => heat.find(h => h.skill_name === s && h.group === g);
  const dist = (data?.distribution || []).map((x: Any) => ({ ...x, name: LEVELS[x.level] || `Level ${x.level}` }));

  /* Stats from real heatmap cells (department view = source of truth).
     Overall Alignment prefers the same average readiness shown on Team Overview. */
  const skillTotals = [...new Set(deptHeat.map(h => h.skill_name))].map(s => {
    const rows = deptHeat.filter(h => h.skill_name === s);
    const met = rows.reduce((a, h) => a + h.met, 0), tot = rows.reduce((a, h) => a + h.total, 0);
    return { skill: s, met, tot, pct: tot ? (met / tot) * 100 : 0 };
  });
  const meeting = skillTotals.filter(s => s.pct >= 50).length;
  const keyGaps = skillTotals.filter(s => s.pct < 50).length;
  const deptsImpacted = [...new Set(deptHeat.filter(h => h.pct < 100).map(h => h.department))].length;
  const heatPct = (() => { const m = deptHeat.reduce((a, h) => a + h.met, 0), t = deptHeat.reduce((a, h) => a + h.total, 0);
    return t ? Math.round((m / t) * 100) : 0; })();
  const alignment = ov.data?.avg_alignment != null ? Math.round(ov.data.avg_alignment) : heatPct;
  const cAlign = useCountUp(alignment), cMeet = useCountUp(meeting),
    cGaps = useCountUp(keyGaps), cDepts = useCountUp(deptsImpacted);

  const showByRole = async () => {
    setMode('role');
    if (roleHeat || roleBusy) return;
    setRoleBusy(true);
    try {
      const emps = asList(await get('/employees'));
      const agg = new Map<string, Any>();
      let failed = 0;
      await Promise.all(emps.map(async (e: Any) => {
        const g = await get(`/employees/${e.id}/gap-analysis`).catch(() => { failed++; return null; });
        const roleName = e.job_role_name || g?.role_name;
        if (!roleName) return;
        (g?.items || []).forEach((it: Any) => {
          const key = `${it.skill_name}||${roleName}`;
          const cur = agg.get(key) || { skill_name: it.skill_name, group: roleName, met: 0, total: 0 };
          cur.total += 1; if (it.state === 'no_gap') cur.met += 1;
          agg.set(key, cur);
        });
      }));
      setRoleFailed(failed);
      setRoleHeat([...agg.values()].map(h => ({ ...h, pct: h.total ? Math.round((h.met / h.total) * 100) : 0 })));
    } catch (e) { errToast(e); setMode('department'); }
    finally { setRoleBusy(false); }
  };

  const exportCsv = () => {
    const rows = [['Skill', mode === 'role' ? 'Role' : 'Department', 'Meeting requirement', 'People checked', 'Percent meeting']];
    heat.forEach(h => rows.push([h.skill_name, h.group, h.met, h.total, `${Math.round(h.pct)}%`]));
    const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = `skill-gaps-by-${mode}.csv`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Download started');
  };

  /* Deep links: dept/role column, skill row, or a named section. */
  useEffect(() => {
    if (loading || !params) return;
    if (params.role) { showByRole(); scrollFlash('gap-col-' + slug(params.role), 1000); }
    else if (params.dept) { setMode('department'); scrollFlash('gap-col-' + slug(params.dept), 550); }
    if (params.skill) scrollFlash('gap-row-' + slug(params.skill), params.role ? 1150 : 600);
    else if (params.section) scrollFlash('gap-' + params.section, 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, loading]);

  const cellView = (c: Any) => {
    if (!c) return { cls: 'gap-cell-na', icon: null, text: '—', title: 'Not applicable — this skill is not required here' };
    const pct = Math.round(c.pct);
    const text = `${c.met} / ${c.total} (${pct}%)`;
    if (pct >= 80) return { cls: 'gap-cell-green', icon: I.checkFill, text, title: `${c.met} of ${c.total} people meet the required level` };
    if (pct > 0) return { cls: 'gap-cell-amber', icon: I.warnFill, text, title: `${c.met} of ${c.total} people meet the required level` };
    return { cls: 'gap-cell-red', icon: I.xFill, text, title: `Nobody here meets the required level yet — or it is not confirmed yet` };
  };
  const stats: Any[] = [
    { icon: I.people, chip: 'purple', tint: 'purple', label: 'Overall Alignment',
      num: <>{cAlign}%</>, sub: 'average readiness across people',
      dest: () => go('People', { people: 'all' }), destLabel: 'Go to People — everyone' },
    { icon: I.check, chip: 'green', tint: 'green', label: 'Skills Meeting Requirement',
      num: <>{cMeet} <small>/ {skillTotals.length}</small></>, sub: 'skills where at least half meet the level',
      dest: () => go('People', { people: 'ready' }), destLabel: 'Go to People who are ready for their role' },
    { icon: I.target, chip: 'red', tint: 'red', label: 'Key Skill Gaps',
      num: <>{cGaps}</>, sub: 'skills where fewer than half meet the level',
      dest: () => go('People', { people: 'needs_training' }), destLabel: 'Go to People who need training' },
    { icon: I.layers, chip: 'blue', tint: 'blue', label: 'Departments Impacted',
      num: <>{cDepts}</>, sub: 'with at least one skill gap',
      dest: () => scrollFlash('gap-heatmap', 60), destLabel: 'See impacted departments in the heatmap below' },
  ];
  const DIST_FILLS = ['#f472b6', '#fbbf24', '#38bdf8', '#a78bfa', '#34d399'];
  return <div className="gap">
    <div className="gap-hero"><HeroArt />
      <h1>Skill <span className="gap-grad">Gaps</span></h1>
      <p>Where your team stands against what each role needs. Numbers like <b>3/6</b> mean 3 of 6 people meet the required level.</p></div>
    {error && <div className="gap-error" role="alert"><span>{error}</span><button onClick={reload}>Try again</button></div>}
    {loading ? <div className="gap-loading" role="status"><span className="gap-spin">◌</span>Loading skill gaps…</div> : <>
      <div className="gap-grid4" id="gap-stats">
        {stats.map((s, i) => <div key={s.label} className={`gap-card gap-stat gap-tint-${s.tint} sg-clickable`}
          style={{ animationDelay: `${0.05 + i * 0.08}s` }} {...cp(s.dest, s.destLabel)}>
          <div className="gap-stathead"><span className={`gap-chip gap-chip-${s.chip}`} style={{ animationDelay: `${i * 0.08}s` }}>{s.icon}</span>
            <span className="gap-statlabel">{s.label}</span></div>
          <div className="gap-statnum">{s.num}</div><div className="gap-statsub">{s.sub}</div></div>)}
      </div>
      <div className="gap-card gap-heatcard" id="gap-heatmap" style={{ animationDelay: '.36s' }}>
        <div className="gap-cardhead"><span className="gap-headicon">{I.bars}</span>
          <h2>Who Meets the Requirement, by Skill and {mode === 'role' ? 'Role' : 'Department'}</h2>
          <span className="gap-sp">
            <span className="gap-toggle" role="tablist" aria-label="Group heatmap by">
              <button role="tab" aria-selected={mode === 'department'} className={mode === 'department' ? 'gap-on' : ''}
                onClick={e => { stop(e); setMode('department'); }}>By Department</button>
              <button role="tab" aria-selected={mode === 'role'} className={mode === 'role' ? 'gap-on' : ''}
                onClick={e => { stop(e); showByRole(); }}>By Role</button>
            </span>
            <button className="gap-btn" onClick={e => { stop(e); exportCsv(); }} disabled={!heat.length}>{I.download} Export</button>
          </span></div>
        {mode === 'role' && roleFailed > 0 && <p className="gap-empty" role="alert" style={{ padding: '10px 0' }}>
          ⚠️ {roleFailed} {roleFailed === 1 ? 'person' : 'people'} could not be checked, so role totals may be incomplete.</p>}
        {roleBusy ? <div className="gap-loading" role="status"><span className="gap-spin">◌</span>Grouping by role…</div>
        : skills.length ? <div className="gap-tablewrap"><table className="gap-table">
          <thead><tr><th>Skill</th>
            {cols.map((g, i) => <th key={g} id={`gap-col-${slug(g)}`} className="gap-colhead sg-clickable"
              {...cp(mode === 'role'
                ? () => go('Role Requirements', { role: g })
                : () => go('People', { dept: g }),
                mode === 'role' ? `Go to Role Requirements for ${g}` : `Go to People in ${g}`)}>
              <span><span style={{ color: COL_FG[i % COL_FG.length], display: 'flex' }}>{colIcon(g, mode)}</span>{g || 'No department'}</span></th>)}</tr></thead>
          <tbody>{skills.map((s, ri) => <tr key={s} id={`gap-row-${slug(s)}`}>
            <td className="gap-skillcell sg-clickable" style={{ animationDelay: `${ri * 0.05}s` }}
              {...cp(() => go('Skills Library', { skill: s }), `Go to ${s} in the Skills Library`)}>
              <span><span className="gap-skillicon">{skillIcon(s)}</span>{s}</span></td>
            {cols.map((g, ci) => { const c = cell(s, g); const v = cellView(c);
              const dest = !c ? () => go('Skills Library', { skill: s })
                : mode === 'role' ? () => go('People', { role: g, skill: s })
                : () => go('People', { dept: g, skill: s });
              const destLabel = !c ? `Go to ${s} in the Skills Library`
                : mode === 'role' ? `Go to People in the ${g} role for ${s}`
                : `Go to People in ${g} for ${s}`;
              return <td key={g} className={`gap-cell ${v.cls} sg-clickable`}
                style={{ animationDelay: `${0.1 + ri * 0.055 + ci * 0.07}s` }}
                {...cp(dest, `${v.title}. ${destLabel}`)}>
                <span>{v.icon}{v.text}</span></td>; })}
          </tr>)}</tbody>
        </table></div>
        : <div className="gap-empty sg-clickable" {...cp(() => go('People', { people: 'all' }), 'Go to People to check them against a role')}>
            <b>No skill gaps to show yet</b>
            Check people against a role first — results will appear here.</div>}
        <div className="gap-legend" id="gap-legend">
          <button type="button" onClick={() => go('People', { people: 'ready' })} title="Go to People who are ready">
            <i className="gap-dot" style={{ background: 'var(--tint-green-bg)' }} /> 80% or more meet the requirement</button>
          <button type="button" onClick={() => go('People', { people: 'small_gaps' })} title="Go to People with small gaps">
            <i className="gap-dot" style={{ background: 'var(--tint-amber-bg)' }} /> Some meet it — training will help</button>
          <button type="button" onClick={() => go('People', { people: 'needs_training' })} title="Go to People who need training">
            <i className="gap-dot" style={{ background: 'var(--tint-rose-bg)' }} /> Nobody confirmed at the required level yet</button>
          <button type="button" onClick={() => go('Skills Library')} title="Go to the Skills Library">
            <i className="gap-dot" style={{ background: 'var(--tint-grey-bg)' }} /> — not applicable here</button>
        </div>
      </div>
      <div className="gap-card gap-distcard sg-clickable" id="gap-distribution" style={{ animationDelay: '.44s' }}
        {...cp(() => go('Skills Library', { section: 'list' }), 'Go to the Skills Library behind these levels')}>
        <div className="gap-cardhead"><span className="gap-headicon">{I.layers}</span>
          <h2>How Skill Levels Are Spread Across the Team</h2></div>
        {dist.some((d: Any) => d.count > 0) ? <ResponsiveContainer width="100%" height={280}>
          <BarChart data={dist}><CartesianGrid strokeDasharray="3 3" stroke="#ece8fb" />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--sg-muted)' }} axisLine={{ stroke: 'var(--sg-track)' }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--sg-muted)' }} axisLine={{ stroke: 'var(--sg-track)' }} />
            <Tooltip formatter={(v: Any) => [v, 'Confirmed skills']}
              contentStyle={{ borderRadius: 13, border: '1px solid rgba(124,58,237,.15)', boxShadow: '0 12px 30px rgba(80,50,180,.16)' }} />
            <RBar dataKey="count" radius={[9, 9, 3, 3]} animationDuration={1100}>
              {dist.map((_: Any, i: number) => <Cell key={i} fill={DIST_FILLS[i % DIST_FILLS.length]} />)}
            </RBar></BarChart></ResponsiveContainer>
        : <div className="gap-empty"><b>No confirmed skills yet</b>
            Confirmed skills will be counted here by level, from Beginner to Expert.</div>}
      </div>
    </>}
  </div>;
}
