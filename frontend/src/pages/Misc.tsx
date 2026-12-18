import { useState } from 'react';
import { get, post, patch, put, download, toast, errToast, type Any } from '../api';
import { Card, Btn, Input, Select, Field, Loading, ErrorBox, Empty, Badge, useFetch, asList, fmtDate, LEVELS } from '../ui';
import { SimpleForm } from './Manage';

const Head = ({ t, s }: Any) => <div><h1 className="text-2xl font-bold text-ink">{t}</h1><p className="text-slate-600 text-sm mt-1">{s}</p></div>;

/* Reports */
const REPORTS = [
  ['org', 'Whole organisation', 'Readiness and gaps across everyone.'],
  ['department', 'By department', 'Compare departments side by side.'],
  ['role', 'By role', 'How each role’s requirements are being met.'],
  ['employee', 'One person', 'A single person’s skills, gaps and plan.'],
  ['learning', 'Training progress', 'Plans created, approved and completed.'],
  ['assessment', 'Assessment results', 'Scores and who still needs review.'],
];
export function Reports() {
  const emps = useFetch(() => get('/employees').catch(() => []));
  const [empId, setEmpId] = useState('');
  const dl = async (type: string, format: string) => {
    try { await download(`/reports/${type}?format=${format}${type === 'employee' && empId ? `&employee_id=${empId}` : ''}`, `${type}-report.${format}`);
      toast('Report downloading'); } catch (e) { errToast(e); }
  };
  return <div className="space-y-5"><Head t="Reports" s="Download a snapshot to share with leadership — as a spreadsheet (CSV) or a printable PDF." />
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{REPORTS.map(([type, t, s]) =>
      <Card key={type} title={t}><p className="text-sm text-slate-600 mb-3">{s}</p>
        {type === 'employee' && <Select className="mb-3" value={empId} onChange={(e: Any) => setEmpId(e.target.value)} aria-label="Choose a person">
          <option value="">Choose a person…</option>{asList(emps.data).map((e: Any) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select>}
        <div className="flex gap-2"><Btn variant="secondary" disabled={type === 'employee' && !empId} onClick={() => dl(type, 'csv')}>⬇ Spreadsheet</Btn>
          <Btn variant="secondary" disabled={type === 'employee' && !empId} onClick={() => dl(type, 'pdf')}>⬇ PDF</Btn></div></Card>)}
    </div></div>;
}

/* Integrations */
export function Integrations() {
  const list = useFetch(() => get('/integrations'));
  const execs = useFetch(() => get('/integrations/executions').catch(() => []));
  const [out, setOut] = useState<Any>({});
  const run = async (key: string, fn: () => Promise<Any>) => {
    setOut({ ...out, [key]: 'Working…' });
    try { const r = await fn(); setOut({ ...out, [key]: JSON.stringify(r.result ?? r.detail ?? r, null, 2) }); execs.reload(); }
    catch (e: Any) { setOut({ ...out, [key]: `⚠️ ${e.message}` }); }
  };
  return <div className="space-y-5"><Head t="Integrations" s="Connect SkillGap AI to the tools your team already uses. Anything not set up yet is clearly marked — nothing pretends to work." />
    <ErrorBox error={list.error} retry={list.reload} />
    {list.loading ? <Loading /> : <div className="grid lg:grid-cols-2 gap-5 items-start">
      {asList(list.data).map((it: Any) => <Card key={it.name} title={it.label || it.name}
        action={<Badge tone={it.status === 'connected' ? 'green' : 'grey'}>{it.status === 'connected' ? '● Connected' : '○ Not set up'}</Badge>}>
        {it.status !== 'connected' && !!it.env_vars?.length &&
          <p className="text-sm text-slate-600 mb-3">To connect, your admin adds these settings on the server: {it.env_vars.map((v: string) =>
            <code key={v} className="bg-slate-100 rounded px-1.5 py-0.5 mx-0.5 text-xs">{v}</code>)}</p>}
        <div className="flex gap-2 mb-3"><Btn variant="secondary" onClick={() => run(it.name + ':test', () => post(`/integrations/${it.name}/test`))}>Test connection</Btn></div>
        <ul className="space-y-2">{(it.tools || []).map((t: Any) => <li key={t.name} className="border border-slate-200 rounded-xl p-3 text-sm">
          <div className="flex justify-between gap-2"><div><p className="font-medium">{t.name}</p><p className="text-slate-600">{t.description}</p></div>
            <Btn variant="ghost" onClick={() => run(`${it.name}:${t.name}`, () => post(`/integrations/${it.name}/tools/${t.name}/call`, { arguments: {} }))}>Try it</Btn></div>
          {out[`${it.name}:${t.name}`] && <pre className="mt-2 bg-slate-50 rounded-lg p-2 text-xs overflow-auto max-h-40">{out[`${it.name}:${t.name}`]}</pre>}
        </li>)}</ul>
        {out[it.name + ':test'] && <pre className="mt-2 bg-slate-50 rounded-lg p-2 text-xs overflow-auto">{out[it.name + ':test']}</pre>}
      </Card>)}
    </div>}
    <Card title="Recent integration activity">
      {asList(execs.data).length ? <ul className="text-sm space-y-1.5">{asList(execs.data).map((x: Any, i: number) =>
        <li key={i} className="flex flex-wrap justify-between gap-2"><span>{x.integration} · {x.tool} — {x.detail || ''}</span>
          <span><Badge tone={String(x.status).match(/ok|success|done/i) ? 'green' : 'amber'}>{x.status}</Badge> <span className="text-slate-500">{fmtDate(x.created_at)}</span></span></li>)}</ul>
      : <Empty title="No integration activity yet" />}</Card>
  </div>;
}

/* Agent Activity */
export function AgentActivity() {
  const runs = useFetch(() => get('/agent-runs').catch(() => []));
  const health = useFetch(() => fetch('/health').then(r => r.json()).catch(() => null));
  return <div className="space-y-5"><Head t="Agent Activity" s="A plain record of what the assistant has done, for whom, and where it paused for your approval." />
    <Card title="System status">{health.loading ? <Loading /> :
      <p className="text-sm">{health.data ? <>🟢 Everything is running. <span className="text-slate-500">{JSON.stringify(health.data)}</span></>
        : '⚪ Could not reach the server just now.'}</p>}</Card>
    <Card title="Assistant runs">
      {runs.loading ? <Loading /> : asList(runs.data).length ? <ul className="space-y-3">
        {asList(runs.data).map((r: Any, i: number) => <li key={r.workflow_id || r.id || i} className="border border-slate-200 rounded-xl p-3 text-sm">
          <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{r.employee_name || (r.employee_id ? `Person #${r.employee_id}` : 'Run')}</p>
            <span><Badge tone={String(r.status).match(/done|complete/i) ? 'green' : String(r.status).match(/wait|paus/i) ? 'amber' : 'blue'}>{r.status}</Badge>
            <span className="text-slate-500 ml-2">{fmtDate(r.created_at)}</span></span></div>
          {!!r.steps?.length && <ol className="mt-2 space-y-1 text-slate-600">{r.steps.map((s: Any, j: number) =>
            <li key={j}>{s.status === 'done' || s.status === 'completed' ? '✅' : '⏳'} {s.label || s.agent}{s.detail ? ` — ${s.detail}` : ''}</li>)}</ol>}
        </li>)}</ul> : <Empty title="No assistant runs yet" hint="Open a person's profile and choose “Run full check”." />}
    </Card></div>;
}

/* How It Works — the one page where technical terms are welcome */
export function HowItWorks() {
  const sections: [string, string[]][] = [
    ['The short version', [
      'You add people and say what each role needs. SkillGap AI reads resumes and documents, suggests skills with the exact evidence sentence, and waits for a human to confirm. Confirmed skills are compared with role requirements to produce a readiness score and a training plan.']],
    ['How a readiness score is calculated', [
      'Each required skill (competency) has a required level (1 Beginner – 5 Expert), an importance weight, an optional must-have (mandatory) flag and a minimum acceptable level.',
      'For every competency we compare the required level with the person’s confirmed (verified) level. Meeting or exceeding it earns full credit; partial credit is proportional to how close the confirmed level is. The alignment score is the weighted average across competencies, shown as a percentage.',
      'Traffic lights: 🟢 80%+ ready · 🟡 55–79% small gaps · 🔴 below 55% needs training · ⚪ not enough information yet.',
      'Crucially, “unknown” is not “lacking”: a skill with no evidence is reported as unknown and prompts an assessment, rather than silently scoring zero without explanation. Every gap line carries a plain-English explanation.']],
    ['Claimed vs confirmed skills', [
      'Skills extracted from a resume start as claimed, with a confidence value and the evidence quote they came from. They do not count toward readiness until an HR reviewer confirms them (optionally adjusting the level) or an assessment verifies them. Rejected skills are kept for audit but excluded from scoring.']],
    ['The assistant (agent workflow)', [
      '“Run full check” executes a multi-agent workflow: a document agent parses uploads into searchable chunks, an extraction agent proposes skills (LLM when configured, otherwise a clearly labelled local keyword engine), a gap agent scores against the role, and a learning agent drafts a phased plan.',
      'The workflow pauses at a human-in-the-loop checkpoint: an HR reviewer approves which extracted skills to accept before scoring continues. Every step, its status and detail are recorded under Agent Activity.']],
    ['Assessments', [
      'Multiple-choice questions are auto-marked against the correct option. Scenario questions are marked against a rubric; when the system cannot mark confidently, the attempt is flagged “needs human review” instead of inventing a score.']],
    ['Training plans', [
      'Plans are generated from confirmed gaps, ordered by importance, in phases. Each item states its objective, a recommended resource, estimated duration, a practice assignment, completion criteria and how it will be assessed. Plans require HR approval; item progress is tracked as not started / in progress / completed.']],
    ['Integrations & honesty labels', [
      'External tools (for example HRIS, LMS, calendar or messaging connectors) are exposed as callable tools. Each integration shows Connected or Not set up, the server settings it needs, a connection test, and a log of executions. Unconfigured integrations never fake a successful result.']],
    ['Privacy & control', [
      'Access is role-based: admins and HR see the whole organisation, managers see their teams, and employees see only their own profile, plan and assessments. The backend enforces these rules on every request — hiding a button is never the only protection. Key actions are written to an audit log (Settings).']],
  ];
  return <div className="space-y-5 max-w-3xl"><Head t="How It Works" s="The full explanation, including the technical details we keep off the other pages." />
    {sections.map(([t, ps]) => <Card key={t} title={t}>{ps.map((p, i) =>
      <p key={i} className="text-sm text-slate-700 leading-relaxed mb-2 last:mb-0">{p}</p>)}</Card>)}
  </div>;
}

/* Settings */
export function Settings({ user, org, refreshOrg }: Any) {
  const members = useFetch(() => get('/organizations/members').catch(() => []));
  const invites = useFetch(() => get('/organizations/invitations').catch(() => []));
  const levels = useFetch(() => get('/proficiency-levels').catch(() => []));
  const audit = useFetch(() => get('/audit-logs').catch(() => null));
  const [orgName, setOrgName] = useState(org?.name || '');
  const [invite, setInvite] = useState(false); const [lastInvite, setLastInvite] = useState<Any>(null);
  const [lvlRows, setLvlRows] = useState<Any[] | null>(null);
  const rows = lvlRows ?? asList(levels.data);
  return <div className="space-y-5"><Head t="Settings" s="Your organisation, who can sign in, and what each skill level means." />
    <Card title="Organisation">
      <form className="flex flex-wrap gap-2" onSubmit={async e => { e.preventDefault();
        try { await patch('/organizations/me', { name: orgName }); toast('Organisation name saved'); refreshOrg(); } catch (err) { errToast(err); } }}>
        <Input className="max-w-sm" value={orgName} onChange={(e: Any) => setOrgName(e.target.value)} aria-label="Organisation name" />
        <Btn type="submit">Save</Btn></form>
      <p className="text-sm text-slate-500 mt-2">You are signed in as {user?.name} ({user?.email}) · role: <b>{user?.role}</b></p>
    </Card>
    <Card title="People who can sign in" action={<Btn onClick={() => setInvite(true)}>+ Invite someone</Btn>}>
      {members.loading ? <Loading /> : asList(members.data).length ? <ul className="divide-y divide-slate-100 text-sm">
        {asList(members.data).map((m: Any) => <li key={m.id} className="py-2.5 flex justify-between gap-3">
          <span><b>{m.name}</b> <span className="text-slate-500">{m.email}</span></span><Badge tone="blue">{m.role}</Badge></li>)}</ul>
      : <Empty title="No members listed" />}
      {!!asList(invites.data).length && <div className="mt-4"><p className="text-sm font-medium mb-1">Invitations sent</p>
        <ul className="text-sm text-slate-600 space-y-1">{asList(invites.data).map((iv: Any, i: number) =>
          <li key={i}>{iv.email} · {iv.role} · {iv.status || 'pending'}</li>)}</ul></div>}
      {lastInvite?.invite_link && <div className="mt-3 bg-brand-50 rounded-lg p-3 text-sm">
        Share this invite link: <code className="break-all">{lastInvite.invite_link}</code>{' '}
        <Btn variant="ghost" onClick={() => { navigator.clipboard?.writeText(lastInvite.invite_link); toast('Link copied'); }}>Copy</Btn></div>}
    </Card>
    <Card title="What each skill level means">
      {levels.loading ? <Loading /> : rows.length ? <div className="space-y-2">
        {rows.map((l: Any, i: number) => <div key={l.level ?? i} className="grid sm:grid-cols-[140px_1fr] gap-2 items-center">
          <span className="text-sm font-medium">{l.level}. {LEVELS[l.level] || l.name}</span>
          <div className="flex gap-2"><Input className="max-w-[180px]" value={l.name || ''} aria-label={`Name for level ${l.level}`}
            onChange={(e: Any) => setLvlRows(rows.map((r, j) => j === i ? { ...r, name: e.target.value } : r))} />
          <Input value={l.description || ''} placeholder="Plain-words description…" aria-label={`Description for level ${l.level}`}
            onChange={(e: Any) => setLvlRows(rows.map((r, j) => j === i ? { ...r, description: e.target.value } : r))} /></div></div>)}
        <Btn onClick={async () => { try { await put('/proficiency-levels', { levels: rows }); toast('Level descriptions saved'); }
          catch (e) { errToast(e); } }}>Save level descriptions</Btn></div>
      : <Empty title="Levels not available" />}
    </Card>
    {audit.data && <Card title="Audit log — who did what">
      {asList(audit.data).length ? <ul className="text-sm space-y-1.5">{asList(audit.data).map((a: Any, i: number) =>
        <li key={i} className="flex flex-wrap justify-between gap-2"><span><b>{a.actor}</b> {a.action}{a.detail ? ` — ${a.detail}` : ''}</span>
          <span className="text-slate-500">{fmtDate(a.created_at)}</span></li>)}</ul>
      : <Empty title="Nothing recorded yet" />}</Card>}
    {invite && <SimpleForm title="Invite someone" close={() => setInvite(false)}
      fields={[['email', 'Email address *', 'email']]}
      submit={async (f: Any) => { const r = await post('/organizations/invitations', { email: f.email, role: f.role || 'hr' });
        setLastInvite(r); toast('Invitation created'); invites.reload(); }} />}
  </div>;
}
