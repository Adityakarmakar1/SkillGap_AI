import { useEffect, useMemo, useRef, useState } from 'react';
import { get, post, toast, errToast, type Any } from '../api';
import { useFetch, asList, fmtDate, lvl, clickProps, stop, scrollFlash } from '../ui';
import './agent.css';

/* Agent Activity — reference-matched. Real data only: /agent-runs,
   /employees, /health. Run Full Check starts the existing workflow
   (POST /employees/{id}/agent-workflow); paused runs keep the human
   approval gate (POST /agent-runs/{workflow_id}/resume). */

const ic = (d: Any, s = 24) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor"
  strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const I = {
  robot: ic(<><rect x="4" y="8" width="16" height="11" rx="4" /><path d="M12 8V4.5M12 4.5h.01" />
    <circle cx="9" cy="13" r="1.1" fill="currentColor" /><circle cx="15" cy="13" r="1.1" fill="currentColor" />
    <path d="M9.5 16.5c.8.7 4.2.7 5 0M2.5 12.5v3M21.5 12.5v3" /></>, 46),
  check: ic(<><circle cx="12" cy="12" r="9" /><path d="m8.5 12.5 2.5 2.5 5-5.5" /></>, 27),
  bolt: ic(<path d="M13 2.5 4.5 13.5H11L9.5 21.5 19 10h-6.5Z" />, 26),
  layers: ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5M3 17.5l9 5 9-5" /></>, 25),
  clock: ic(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>, 26),
  play: ic(<path d="M7 4.5v15l13-7.5Z" />, 15),
  shield: ic(<><path d="M12 3 5 5.5v5c0 4.6 3 8.4 7 10 4-1.6 7-5.4 7-10v-5Z" /><path d="m9 11.5 2.2 2.2L15.5 9.5" /></>, 24),
};
const STEP_ICON: Any = {
  skill_intelligence: ic(<><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3M8.5 11h5M11 8.5v5" /></>, 20),
  gap_analysis: ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>, 20),
  learning_strategy: ic(<><path d="M12 4 22 9l-10 5L2 9Z" /><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5" /></>, 20),
  evidence_review: I.shield,
  manual_review: ic(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-3.6 4.5-5 8-5s6.5 1.4 8 5" /></>, 20),
};
const AVA = ['linear-gradient(135deg,#8b5cf6,#d946ef)', 'linear-gradient(135deg,#38bdf8,#6366f1)',
  'linear-gradient(135deg,#2dd4bf,#0ea5e9)', 'linear-gradient(135deg,#f59e0b,#f43f5e)',
  'linear-gradient(135deg,#a855f7,#6366f1)', 'linear-gradient(135deg,#34d399,#14b8a6)'];
const initials = (n: string) => (n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();

function runState(status: string) {
  const s = String(status || '').toLowerCase();
  if (/await|paus|review/.test(s) && !/manual/.test(s)) return { key: 'waiting', label: 'Paused for approval', cls: 'amber', dot: '⏸' };
  if (/manual/.test(s)) return { key: 'attention', label: 'Needs a human look', cls: 'orange', dot: '👋' };
  if (/llm_not|not_configured|blocked/.test(s)) return { key: 'attention', label: 'AI key not set up', cls: 'grey', dot: '🔑' };
  if (/fail|error/.test(s)) return { key: 'attention', label: 'Failed', cls: 'red', dot: '⚠' };
  if (/run|progress|working/.test(s)) return { key: 'running', label: 'Running', cls: 'purple', dot: '' };
  if (/complete|done|finish/.test(s)) return { key: 'done', label: 'Completed', cls: 'green', dot: '✓' };
  return { key: 'other', label: status || 'Recorded', cls: 'grey', dot: '•' };
}
function stepState(status: string) {
  const s = String(status || '').toLowerCase();
  if (/complete|done/.test(s)) return { cls: 'done', mark: '✓', label: 'Done' };
  if (/await|paus|review/.test(s)) return { cls: 'waiting', mark: '⏸', label: 'Paused for you' };
  if (/block|llm_not/.test(s)) return { cls: 'blocked', mark: '🔑', label: 'Blocked' };
  if (/fail|error/.test(s)) return { cls: 'failed', mark: '✕', label: 'Failed' };
  if (/run|progress/.test(s)) return { cls: 'running', mark: '●', label: 'Working' };
  return { cls: 'pending', mark: '○', label: 'Not run yet' };
}
const ago = (d: Any) => {
  if (!d) return '';
  const mins = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.round(h / 24)} day(s) ago`;
};
function useCountUp(target: number, ms = 1000) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    let raf = 0; const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/* Cute robot assistant, recreated inline SVG */
function Robot({ x, y, s = 1, laptop = false }: Any) {
  return <g transform={`translate(${x} ${y}) scale(${s})`}><g style={{ animation: 'agtBob 4.5s ease-in-out infinite' }}>
    <ellipse cx="0" cy="92" rx="54" ry="9" fill="#7c3aed" opacity=".14" />
    <path d="M-34 34 C-52 44,-56 62,-48 76" stroke="#e9e4fb" strokeWidth="15" strokeLinecap="round" fill="none" />
    <path d="M34 34 C52 28,58 14,54 2" stroke="#e9e4fb" strokeWidth="15" strokeLinecap="round" fill="none" />
    <circle cx="54" cy="0" r="9" fill="#a855f7" />
    <rect x="-36" y="26" width="72" height="58" rx="24" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
    <circle cx="0" cy="52" r="9" fill="#ede9fe" />
    <path d="M-4 52l3 3 5-6" stroke="#7c3aed" strokeWidth="2.4" fill="none" strokeLinecap="round" />
    <rect x="-46" y="-44" width="92" height="74" rx="34" fill="#fff" stroke="#ddd6fe" strokeWidth="2" />
    <rect x="-58" y="-22" width="13" height="30" rx="6.5" fill="#a855f7" />
    <rect x="45" y="-22" width="13" height="30" rx="6.5" fill="#a855f7" />
    <rect x="-36" y="-34" width="72" height="54" rx="25" fill="#241055" />
    <g className="agt-robot-eyes">
      <path d="M-22 -8c3-5 9-5 12 0" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M10 -8c3-5 9-5 12 0" stroke="#67e8f9" strokeWidth="4" fill="none" strokeLinecap="round" /></g>
    <path d="M-8 7c5 5 11 5 16 0" stroke="#c084fc" strokeWidth="3.4" fill="none" strokeLinecap="round" />
    <circle cx="-27" cy="4" r="5" fill="#f9a8d4" opacity=".75" /><circle cx="27" cy="4" r="5" fill="#f9a8d4" opacity=".75" />
    <path d="M0 -44v-12" stroke="#a78bfa" strokeWidth="4" strokeLinecap="round" /><circle cx="0" cy="-60" r="6" fill="#fbbf24" />
    {laptop && <g><defs><linearGradient id="agtLap" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#a855f7" /><stop offset="1" stopColor="#6d28d9" /></linearGradient></defs>
      <rect x="-42" y="58" width="84" height="36" rx="8" fill="url(#agtLap)" />
      <path d="M-7 69l13 7-13 7Z" fill="#fff" opacity=".92" /></g>}
  </g></g>;
}
function HeroArt() {
  return <svg className="agt-art" viewBox="0 0 520 230" aria-hidden>
    <path d="M60 190 C 170 110, 250 220, 360 150 C 420 112, 470 130, 520 105 L520 230 L60 230Z" fill="#c4b5fd" opacity=".28" />
    <path d="M90 210 C 200 140, 290 230, 400 168 C 450 140, 490 150, 520 135 L520 230 L90 230Z" fill="#a78bfa" opacity=".22" />
    <g transform="translate(402 30) rotate(3)"><g style={{ animation: 'agtBob 6s ease-in-out .6s infinite' }}>
      <rect width="98" height="128" rx="16" fill="#e0f2fe" opacity=".75" stroke="#bae6fd" strokeWidth="2" />
      {[20, 58, 96].map(y => <g key={y}>
        <rect x="13" y={y} width="23" height="23" rx="7" fill="#2dd4bf" />
        <path d={`M18.5 ${y + 11.5}l4.5 4.5L30 ${y + 6.5}`} stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
        <rect x="45" y={y + 3} width="42" height="7" rx="3.5" fill="#a5b4fc" />
        <rect x="45" y={y + 14} width="30" height="7" rx="3.5" fill="#c7d2fe" /></g>)}
    </g></g>
    <Robot x={322} y={94} s={0.94} />
    <path d="M252 40l2.4 6 6 2.4-6 2.4L252 57l-2.4-6.2-6-2.4 6-2.4Z" fill="#fbbf24" />
    <path d="M282 66l1.8 4.5 4.5 1.8-4.5 1.8L282 79l-1.8-4.9-4.5-1.8 4.5-1.8Z" fill="#f59e0b" />
  </svg>;
}
function EmptyArt() {
  return <svg width="230" height="168" viewBox="0 0 230 168" aria-hidden>
    <ellipse cx="115" cy="86" rx="102" ry="66" fill="#ede9fe" opacity=".65" />
    <ellipse cx="70" cy="104" rx="52" ry="36" fill="#ddd6fe" opacity=".5" />
    <ellipse cx="164" cy="100" rx="48" ry="34" fill="#e9d5ff" opacity=".45" />
    <path d="M28 52l14 8M34 36l11 12M202 52l-14 8M196 36l-11 12" stroke="#a855f7" strokeWidth="4" strokeLinecap="round" />
    <Robot x={115} y={66} s={0.82} laptop />
  </svg>;
}

const innerClick = (fn: () => void, label: string) => ({
  role: 'link' as const, tabIndex: 0, 'aria-label': label, title: label,
  onClick: (e: Any) => { stop(e); fn(); },
  onKeyDown: (e: Any) => { stop(e); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } },
});

export default function AgentActivity({ go, params }: Any) {
  go = go || (() => {}); params = params || {};
  const runsQ = useFetch(() => get('/agent-runs'));
  const empsQ = useFetch(() => get('/employees').catch(() => []));
  const healthQ = useFetch(() => fetch('/health').then(r => r.json()).catch(() => null));
  const [filter, setFilter] = useState('all');
  const [open, setOpen] = useState('');
  const [picker, setPicker] = useState(false);
  const [pick, setPick] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const st = String(params.status || '').toLowerCase();
    setFilter(st === 'pending' || st === 'waiting' ? 'waiting'
      : st === 'completed' || st === 'done' ? 'done'
      : st === 'today' ? 'today'
      : st === 'attention' ? 'attention' : 'all');
    if (params.section || st) scrollFlash(`agt-${params.section || 'runs'}`, 450);
  }, [params.status, params.section]);
  const showRuns = (f: string) => { setFilter(f); scrollFlash('agt-runs', 60); };
  const runs = asList(runsQ.data);
  const emps = asList(empsQ.data);
  const empById: Any = useMemo(() => Object.fromEntries(emps.map((e: Any) => [e.id, e])), [emps]);
  const llmOn = !!healthQ.data?.llm_configured;
  const sortedEmps = [...emps].sort((a, b) => (b.pending_reviews || 0) - (a.pending_reviews || 0));
  const suggested = sortedEmps.find((e: Any) => (e.pending_reviews || 0) > 0) || sortedEmps[0];
  const pickId = pick || (suggested ? String(suggested.id) : '');

  const today = new Date().toDateString();
  const counts = useMemo(() => ({
    all: runs.length,
    today: runs.filter((r: Any) => r.created_at && new Date(r.created_at).toDateString() === today).length,
    waiting: runs.filter((r: Any) => runState(r.status).key === 'waiting').length,
    done: runs.filter((r: Any) => runState(r.status).key === 'done').length,
    attention: runs.filter((r: Any) => runState(r.status).key === 'attention').length,
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [runs]);
  const cToday = useCountUp(counts.today), cTotal = useCountUp(counts.all), cPending = useCountUp(counts.waiting);
  const shown = runs.filter((r: Any) => filter === 'all' ? true
    : filter === 'today' ? (r.created_at && new Date(r.created_at).toDateString() === today)
    : runState(r.status).key === filter);

  const liveRef = useRef(false);
  liveRef.current = busy || runs.some((r: Any) => runState(r.status).key === 'running');
  useEffect(() => {
    const t = setInterval(() => { if (liveRef.current) runsQ.reload(); }, 8000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRun = async () => {
    if (!pickId) return;
    setBusy(true);
    try {
      const r = await post(`/employees/${pickId}/agent-workflow`);
      toast(runState(r.status).key === 'waiting'
        ? 'Assistant paused — it needs your approval below'
        : `Assistant run recorded: ${runState(r.status).label}`);
      await runsQ.reload(); empsQ.reload();
      if (r.workflow_id) setOpen(r.workflow_id);
      setFilter('all'); setPicker(false);
    } catch (e) { errToast(e); } finally { setBusy(false); }
  };
  const refresh = () => { runsQ.reload(); empsQ.reload(); healthQ.reload(); };

  return <div className="agt-page">
    <header className="agt-hero">
      <HeroArt />
      <div className="agt-hero-text">
        <div className="agt-title-row">
          <span className="agt-title-icon">{I.robot}</span>
          <h1>Agent <span className="agt-grad">Activity</span></h1>
        </div>
        <p>A plain record of what the assistant has done, for whom, and where it paused for your approval.</p>
      </div>
    </header>

    <div className="agt-stats">
      <div className="agt-card agt-stat agt-tint-green sg-clickable" style={{ animationDelay: '.05s' }}
        {...clickProps(() => showRuns('all'), 'See assistant runs')}>
        <span className={`agt-chipicon ${healthQ.loading ? 'agt-t-purple' : healthQ.data ? 'agt-t-green' : 'agt-t-red'}`}>{I.check}</span>
        <div>
          <h3>System Status</h3>
          <p>{healthQ.loading ? 'Checking the server…'
            : healthQ.data ? (llmOn ? 'Online and running smoothly' : 'Online — AI key not set up yet, runs will say so honestly')
            : 'Could not reach the server just now'}</p>
        </div>
        {healthQ.loading
          ? <span className="agt-live checking"><i />Checking</span>
          : healthQ.data
            ? <span className="agt-live"><i />Live</span>
            : <span className="agt-live off"><i />Offline</span>}
      </div>
      <div className="agt-card agt-stat agt-tint-purple sg-clickable" style={{ animationDelay: '.13s' }}
        {...clickProps(() => showRuns('today'), 'See assistant runs from today')}>
        <span className="agt-chipicon agt-t-purple">{I.bolt}</span>
        <div><div className="agt-stat-num">{cToday}</div><div className="agt-stat-label">Runs Today</div></div>
      </div>
      <div className="agt-card agt-stat agt-tint-purple sg-clickable" style={{ animationDelay: '.21s' }}
        {...clickProps(() => showRuns('all'), 'See all assistant runs')}>
        <span className="agt-chipicon agt-t-purple">{I.layers}</span>
        <div><div className="agt-stat-num">{cTotal}</div><div className="agt-stat-label">Total Runs</div></div>
      </div>
      <div className="agt-card agt-stat agt-tint-orange sg-clickable" style={{ animationDelay: '.29s' }}
        {...clickProps(() => showRuns('waiting'), 'See runs pending approval')}>
        <span className="agt-chipicon agt-t-orange">{I.clock}</span>
        <div><div className="agt-stat-num">{counts.waiting ? cPending : '—'}</div>
          <div className="agt-stat-label">Pending Approval</div></div>
      </div>
    </div>

    <section className="agt-card agt-runs-card" id="agt-runs" style={{ animationDelay: '.37s' }}>
      <div className="agt-runs-head">
        <span className="agt-chipicon agt-t-purple" style={{ width: 48, height: 48 }}>{I.layers}</span>
        <h3>Assistant Runs</h3>
        <button className="agt-refresh" onClick={refresh} aria-label="Refresh agent activity" title="Refresh">↻</button>
        <button className="agt-btn agt-btn-grad" onClick={() => setPicker(p => !p)} aria-expanded={picker}>
          + Run Full Check</button>
      </div>

      {picker && <div className="agt-picker" id="agt-picker" onClick={stop} onKeyDown={stop}>
        <h4>Run a full check</h4>
        <p>Pick a person and the assistant will read their evidence, pause for your approval,
          then score readiness and draft a training plan.</p>
        {emps.length ? <div className="agt-picker-row">
          <select className="agt-select" aria-label="Choose a person to check" value={pickId}
            onChange={e => setPick(e.target.value)}>
            {sortedEmps.map((e: Any) => <option key={e.id} value={e.id}>
              {e.full_name}{e.department ? ` · ${e.department}` : ''}
              {(e.pending_reviews || 0) > 0 ? ` · ${e.pending_reviews} waiting for review` : ''}
            </option>)}
          </select>
          <button className="agt-btn agt-btn-grad" disabled={busy || !pickId} onClick={startRun}>
            {busy ? <><span className="agt-spin" />Assistant working…</> : <>{I.play}Run full check</>}
          </button>
          <button className="agt-btn" onClick={() => setPicker(false)}>Cancel</button>
        </div> : <p className="agt-note">No people yet — add someone on the People page first, then run a full check.</p>}
        {!llmOn && !healthQ.loading && healthQ.data &&
          <p className="agt-warn">🔑 No AI key is configured on the server yet, so a run right now will be
            recorded honestly as “AI key not set up” instead of inventing skills.</p>}
        {suggested && (suggested.pending_reviews || 0) > 0 &&
          <p className="agt-note" style={{ marginTop: 10 }}>Suggested:{' '}
            <b className="sg-clickable agt-person-link"
              {...innerClick(() => go('People', { empId: suggested.id, section: 'review' }),
                `Open ${suggested.full_name} — skills waiting for review`)}>{suggested.full_name}</b> has{' '}
            {suggested.pending_reviews} skill(s) waiting for your review.</p>}
      </div>}

      {runs.length > 0 && <div className="agt-filters" role="tablist" aria-label="Filter runs">
        {[['all', 'All', counts.all], ['today', 'Today', counts.today], ['waiting', 'Pending approval', counts.waiting],
          ['done', 'Completed', counts.done], ['attention', 'Needs attention', counts.attention]].map(([k, label, n]) =>
          <button key={k as string} role="tab" aria-selected={filter === k}
            className={filter === k ? 'on' : ''} onClick={() => setFilter(k as string)}>
            {label}<em>{n as number}</em></button>)}
      </div>}

      {runsQ.error && <div className="agt-error" role="alert"><span>⚠️ {runsQ.error}</span>
        <button onClick={runsQ.reload}>Try again</button></div>}
      {runsQ.loading && !runs.length
        ? <div className="agt-loading"><span className="agt-spin dark" style={{ marginRight: 8 }} />Loading agent activity…</div>
        : !runs.length ? <div className="agt-empty sg-clickable"
            {...clickProps(() => { setPicker(true); scrollFlash('agt-picker', 80); }, 'Run a full check')}>
            <div className="agt-empty-art"><EmptyArt /></div>
            <h4>No assistant runs yet</h4>
            <p>Open a person’s profile and choose “Run full check”.</p>
            <button className="agt-btn agt-btn-outline" onKeyDown={stop}
              onClick={e => { stop(e); setPicker(true); }}>
              {I.play}Run Full Check</button>
          </div>
        : !shown.length ? <div className="agt-empty sg-clickable"
            {...clickProps(() => setFilter('all'), 'Show all assistant runs')}>
            <h4>Nothing in this view</h4><p>No runs match this filter yet — tap to show all runs.</p></div>
        : <ul className="agt-runs">
            {shown.map((r: Any, i: number) => {
              const id = r.workflow_id || String(r.id);
              return <RunCard key={id} r={r} i={i} emp={empById[r.employee_id]} go={go}
                open={open === id} toggle={() => setOpen(open === id ? '' : id)}
                reload={() => { runsQ.reload(); empsQ.reload(); }} />;
            })}
          </ul>}
    </section>
  </div>;
}

function RunCard({ r, i, emp, open, toggle, reload, go }: Any) {
  go = go || (() => {});
  const st = runState(r.status);
  const steps: Any[] = r.steps || [];
  const doneCount = steps.filter(s => stepState(s.status).cls === 'done').length;
  const name = emp?.full_name || (r.employee_id ? `Person #${r.employee_id}` : 'Assistant run');
  const toPerson = (section?: string) => r.employee_id
    ? go('People', { empId: r.employee_id, ...(section ? { section } : {}) })
    : go('People', { people: 'pending' });
  const stepDest = (step: Any): [() => void, string] => {
    const k = `${step.agent || ''} ${step.label || ''}`.toLowerCase();
    if (/gap|score|readiness|alignment/.test(k))
      return [() => go('Skill Gaps', r.employee_id ? { empId: r.employee_id } : {}),
        `Go to Skill Gaps — ${name}’s readiness`];
    if (/learn|training|plan|strategy/.test(k))
      return [() => go('Training Plans', r.employee_id
          ? { planEmpId: r.employee_id, empId: r.employee_id } : {}),
        `Go to Training Plans — ${name}’s plan`];
    return [() => toPerson('review'), `Open ${name} — extracted skills and evidence review`];
  };
  return <li className={`agt-run ${st.key}`} style={{ animationDelay: `${Math.min(i, 8) * 0.06}s` }}>
    <div className="agt-run-head sg-clickable" aria-expanded={open}
      {...clickProps(toggle, `${open ? 'Collapse' : 'Expand'} run for ${name}`)}>
      <span className="agt-ava" style={{ background: AVA[(r.employee_id || i) % AVA.length] }}>{initials(name)}</span>
      <span className="agt-run-who">
        <b className="sg-clickable agt-person-link"
          {...innerClick(() => toPerson(), `Open ${name} on the People page`)}>{name}</b>
        <small>{[emp?.designation, emp?.department].filter(Boolean).join(' · ') || 'Full skill check'}
          {' · '}started {ago(r.created_at)} · {fmtDate(r.created_at)}</small>
      </span>
      {!!steps.length && <span className="agt-progress">
        <span className="agt-dots">{steps.map((s, j) =>
          <i key={j} className={stepState(s.status).cls} title={`${s.label || s.agent}: ${stepState(s.status).label}`} />)}</span>
        <small>{doneCount}/{steps.length} steps</small></span>}
      <span className={`agt-chip ${st.cls}`}>
        {st.key === 'running' ? <i className="agt-livedot" /> : `${st.dot} `}{st.label}</span>
      <span className={`agt-chev ${open ? 'open' : ''}`} aria-hidden>⌄</span>
    </div>
    <div className={`agt-run-body ${open ? 'open' : ''}`}>
      <div className="agt-run-inner"><div className="agt-run-pad">
        {r.engine && <p className="agt-engine sg-clickable"
          {...clickProps(() => go('Integrations'), 'Go to Integrations — engine and tool setup')}>
          Engine: <code>{r.engine}</code></p>}
        {steps.length ? <ol className="agt-trace">
          {steps.map((s, j) => {
            const ss = stepState(s.status);
            const [destFn, destLabel] = stepDest(s);
            return <li key={j} className={`${ss.cls} sg-clickable`} style={{ animationDelay: `${j * 0.07}s` }}
              {...clickProps(destFn, destLabel)}>
              <span className="agt-trace-icon">{STEP_ICON[s.agent] || STEP_ICON.manual_review}<em>{ss.mark}</em></span>
              <span className="agt-trace-main">
                <b>{s.label || s.agent}</b>
                {s.detail && <small>{s.detail}</small>}
              </span>
              <span className={`agt-chip sm ${ss.cls === 'done' ? 'green' : ss.cls === 'waiting' ? 'amber'
                : ss.cls === 'failed' || ss.cls === 'blocked' ? 'red' : ss.cls === 'running' ? 'purple' : 'grey'}`}>
                {ss.label}</span>
            </li>;
          })}
        </ol> : <p className="agt-note sg-clickable"
          {...clickProps(() => toPerson(), `Open ${name} on the People page`)}>
          No step detail was recorded for this run.</p>}
        {st.key === 'waiting' && <ReviewGate r={r} emp={emp} reload={reload} go={go} />}
        {st.key === 'attention' && /manual/i.test(String(r.status)) &&
          <p className="agt-note sg-clickable"
            {...clickProps(() => toPerson(), `Open ${name}’s profile to add evidence`)}>
            Too little evidence was found to score confidently. Open{' '}
            {name.split(' ')[0]}’s profile on the People page to add a resume or documents,
            then run the check again.</p>}
      </div></div>
    </div>
  </li>;
}

/* Human approval gate: approve extracted skills, then resume the workflow */
function ReviewGate({ r, emp, reload, go }: Any) {
  go = go || (() => {});
  const skillsQ = useFetch(
    () => emp ? get(`/employees/${emp.id}/skills`).catch(() => []) : Promise.resolve([]), [emp?.id]);
  const pending = asList(skillsQ.data).filter((s: Any) => s.verification_status === 'pending_review');
  const [checked, setChecked] = useState<Any>({});
  const [busy, setBusy] = useState(false);
  const isChecked = (s: Any) => checked[s.id] !== false;
  const approved = pending.filter(isChecked);
  const resume = async () => {
    setBusy(true);
    try {
      const res = await post(`/agent-runs/${r.workflow_id}/resume`,
        { approved_skill_ids: approved.map((s: Any) => s.id) });
      toast(`Approved ${approved.length} skill(s) — assistant ${runState(res.status).label.toLowerCase()}`);
      reload();
    } catch (e) { errToast(e); } finally { setBusy(false); }
  };
  return <div className="agt-gate">
    <div className="agt-gate-head sg-clickable"
      {...clickProps(() => emp ? go('People', { empId: emp.id, section: 'review' })
          : go('People', { people: 'pending' }),
        emp ? `Open ${emp.full_name} — evidence review` : 'Go to People — skills waiting for review')}>
      <span className="agt-gate-icon">{I.shield}</span>
      <div><h4>⏸ Paused for your approval</h4>
        <p>The assistant found these skills in {emp ? `${emp.full_name.split(' ')[0]}’s` : 'the'} evidence.
          Nothing counts as confirmed until you approve it. Untick anything you don’t trust —
          it stays unconfirmed, and the assistant finishes the scoring and training plan.</p></div>
    </div>
    {skillsQ.loading
      ? <div className="agt-loading"><span className="agt-spin dark" style={{ marginRight: 8 }} />Loading skills to review…</div>
      : pending.length ? <>
        <ul className="agt-gate-skills">
          {pending.map((s: Any) => <li key={s.id} className={isChecked(s) ? 'on' : ''}>
            <label>
              <input type="checkbox" checked={isChecked(s)}
                onChange={e => setChecked({ ...checked, [s.id]: e.target.checked })} />
              <span className="agt-gate-skill-main">
                <b className="sg-clickable agt-person-link" role="link" tabIndex={0}
                  aria-label={`See ${s.skill_name} in the Skills Library`}
                  title={`See ${s.skill_name} in the Skills Library`}
                  onClick={e => { e.preventDefault(); stop(e);
                    go('Skills Library', { skill: s.skill_name, q: s.skill_name }); }}
                  onKeyDown={e => { stop(e); if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault(); go('Skills Library', { skill: s.skill_name, q: s.skill_name }); } }}>
                  {s.skill_name}</b>{s.category && <em>{s.category}</em>}
                <small>Claimed level: {lvl(s.claimed_level)}
                  {s.confidence != null ? ` · confidence ${Math.round(s.confidence * (s.confidence <= 1 ? 100 : 1))}%` : ''}
                  {s.source ? ` · found in ${s.source}` : ''}</small>
                {s.evidence && <blockquote>“{s.evidence}”</blockquote>}
              </span>
            </label>
          </li>)}
        </ul>
        <div className="agt-gate-actions">
          <button className="agt-btn agt-btn-grad" disabled={busy} onClick={resume}>
            {busy ? <><span className="agt-spin" />Finishing up…</>
              : <>✓ Approve {approved.length} skill{approved.length === 1 ? '' : 's'} &amp; continue</>}</button>
          <small>{pending.length - approved.length > 0
            ? `${pending.length - approved.length} unticked skill(s) will stay unconfirmed.`
            : 'All listed skills will be confirmed at their claimed level.'}</small>
        </div>
      </> : <>
        <p className="agt-note" style={{ marginTop: 14 }}>No skills are waiting for review for this person
          right now — they may already have been reviewed on the profile page.
          You can still resume to finish the run.</p>
        <div className="agt-gate-actions">
          <button className="agt-btn agt-btn-grad" disabled={busy} onClick={resume}>
            {busy ? <><span className="agt-spin" />Finishing up…</> : <>{I.play}Resume &amp; finish run</>}</button>
        </div>
      </>}
  </div>;
}
