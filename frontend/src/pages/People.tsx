import { useEffect, useState } from 'react';
import { get, post, patch, del, download, toast, errToast, type Any } from '../api';
import { Card, Btn, Input, Select, Field, Modal, Loading, ErrorBox, Empty, Traffic, Badge, useFetch, asList, LEVELS, lvl, fmtDate, Textarea } from '../ui';

export default function People({ user, openId, clearOpen }: Any) {
  const [q, setQ] = useState(''); const [dept, setDept] = useState(''); const [status, setStatus] = useState('');
  const [sel, setSel] = useState<number | null>(openId || null);
  const [showAdd, setShowAdd] = useState(false); const [showImport, setShowImport] = useState(false);
  useEffect(() => { if (openId) { setSel(openId); clearOpen?.(); } }, [openId]); // eslint-disable-line
  const qs = new URLSearchParams({ ...(q && { q }), ...(dept && { department: dept }), ...(status && { status }) }).toString();
  const list = useFetch(() => get(`/employees${qs ? '?' + qs : ''}`), [qs]);
  const roles = useFetch(() => get('/job-roles'));
  const emps = asList(list.data);
  const depts = [...new Set(emps.map((e: Any) => e.department).filter(Boolean))];
  if (sel) return <EmployeeDetail id={sel} user={user} back={() => { setSel(null); list.reload(); }} roles={asList(roles.data)} />;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-2xl font-bold text-ink">People</h1>
        <p className="text-slate-600 text-sm mt-1">Everyone in your organisation and how ready they are for their role.</p></div>
      <div className="flex flex-wrap gap-2">
        <Btn variant="secondary" onClick={async () => { try { await download('/employees/export.csv', 'people.csv'); toast('Download started'); } catch (e) { errToast(e); } }}>⬇ Export spreadsheet</Btn>
        <Btn variant="secondary" onClick={() => setShowImport(true)}>⬆ Import spreadsheet</Btn>
        <Btn onClick={() => setShowAdd(true)}>+ Add person</Btn></div></div>
    <Card>
      <div className="grid sm:grid-cols-3 gap-3 mb-4">
        <Input placeholder="🔍 Search by name or email…" value={q} onChange={(e: Any) => setQ(e.target.value)} aria-label="Search people" />
        <Select value={dept} onChange={(e: Any) => setDept(e.target.value)} aria-label="Filter by department">
          <option value="">All departments</option>{depts.map(d => <option key={d}>{d}</option>)}</Select>
        <Select value={status} onChange={(e: Any) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option><option value="active">Active</option><option value="archived">Archived</option></Select>
      </div>
      <ErrorBox error={list.error} retry={list.reload} />
      {list.loading ? <Loading /> : emps.length ? <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-slate-500 border-b border-slate-200">
          <th className="py-2 pr-3 font-medium">Name</th><th className="py-2 pr-3 font-medium">Department</th>
          <th className="py-2 pr-3 font-medium">Role</th><th className="py-2 pr-3 font-medium">Readiness</th>
          <th className="py-2 pr-3 font-medium">To review</th><th /></tr></thead>
        <tbody>{emps.map((e: Any) => <tr key={e.id} className="border-b border-slate-100 hover:bg-slate-50">
          <td className="py-3 pr-3"><p className="font-medium text-ink">{e.full_name}</p><p className="text-xs text-slate-500">{e.email}{e.designation ? ` · ${e.designation}` : ''}</p></td>
          <td className="py-3 pr-3">{e.department || '—'}</td><td className="py-3 pr-3">{e.job_role_name || 'No role set'}</td>
          <td className="py-3 pr-3"><Traffic score={e.alignment_score} light={e.traffic_light} /></td>
          <td className="py-3 pr-3">{e.pending_reviews ? <Badge tone="amber">{e.pending_reviews} waiting</Badge> : <span className="text-slate-400">—</span>}</td>
          <td className="py-3 text-right"><Btn variant="secondary" onClick={() => setSel(e.id)}>Open</Btn></td></tr>)}</tbody>
      </table></div> : <Empty title="No people found" hint="Add your first person, or import a spreadsheet of your team." />}
    </Card>
    {showAdd && <AddPerson roles={asList(roles.data)} close={() => setShowAdd(false)} done={() => { setShowAdd(false); list.reload(); }} />}
    {showImport && <ImportPeople close={() => setShowImport(false)} done={() => { setShowImport(false); list.reload(); }} />}
  </div>;
}

function AddPerson({ roles, close, done }: Any) {
  const [f, setF] = useState<Any>({ full_name: '', email: '', department: '', designation: '', years_experience: 0, job_role_id: '' });
  const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: Any) => setF({ ...f, [k]: e.target.value });
  return <Modal title="Add a person" onClose={close}><form className="space-y-3" onSubmit={async e => {
    e.preventDefault(); setBusy(true);
    try { await post('/employees', { ...f, years_experience: Number(f.years_experience) || 0, job_role_id: f.job_role_id ? Number(f.job_role_id) : null });
      toast(`${f.full_name} added`); done(); } catch (err) { errToast(err); } finally { setBusy(false); } }}>
    <Field label="Full name *"><Input required value={f.full_name} onChange={set('full_name')} /></Field>
    <Field label="Work email *"><Input required type="email" value={f.email} onChange={set('email')} /></Field>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Department"><Input value={f.department} onChange={set('department')} placeholder="e.g. Engineering" /></Field>
      <Field label="Job title"><Input value={f.designation} onChange={set('designation')} placeholder="e.g. Analyst" /></Field>
      <Field label="Years of experience"><Input type="number" min="0" value={f.years_experience} onChange={set('years_experience')} /></Field>
      <Field label="Role they should match"><Select value={f.job_role_id} onChange={set('job_role_id')}>
        <option value="">Decide later</option>{roles.map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select></Field>
    </div>
    <div className="flex justify-end gap-2 pt-2"><Btn variant="secondary" onClick={close}>Cancel</Btn>
      <Btn type="submit" disabled={busy}>{busy ? 'Adding…' : 'Add person'}</Btn></div></form></Modal>;
}

function ImportPeople({ close, done }: Any) {
  const [preview, setPreview] = useState<Any>(null); const [busy, setBusy] = useState(false);
  const pick = async (file: File) => {
    setBusy(true); const fd = new FormData(); fd.append('file', file);
    try { setPreview(await post('/employees/import/preview', fd)); } catch (e) { errToast(e); } finally { setBusy(false); }
  };
  return <Modal title="Import people from a spreadsheet" onClose={close} wide>
    <p className="text-sm text-slate-600 mb-3">Upload a CSV or Excel (.xlsx) file with columns like <b>full_name, email, department, designation</b>.
      We will show you a preview first — nothing is saved until you confirm.</p>
    <Input type="file" accept=".csv,.xlsx,.xls" aria-label="Choose spreadsheet"
      onChange={(e: Any) => e.target.files?.[0] && pick(e.target.files[0])} />
    {busy && <Loading text="Reading your file…" />}
    {preview && <div className="mt-4 space-y-3">
      <p className="text-sm"><Badge tone="green">{preview.valid_count ?? preview.rows?.length ?? 0} ready to import</Badge>{' '}
        {!!preview.errors?.length && <Badge tone="red">{preview.errors.length} row(s) with problems</Badge>}</p>
      {!!preview.errors?.length && <ul className="text-sm text-red-700 bg-red-50 rounded-lg p-3 space-y-1">
        {preview.errors.map((x: Any, i: number) => <li key={i}>Row {x.row}: {x.error}</li>)}</ul>}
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
export function EmployeeDetail({ id, user, back, roles = [] }: Any) {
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
  const canEdit = ['admin', 'hr', 'manager'].includes(user?.role);
  const refresh = () => { emp.reload(); skills.reload(); gap.reload(); history.reload(); plans.reload(); runs.reload(); };
  const act = async (label: string, fn: () => Promise<Any>, ok: string) => {
    setBusy(label); try { const r = await fn(); toast(ok); refresh(); return r; }
    catch (err) { errToast(err); } finally { setBusy(''); }
  };
  if (emp.loading) return <Loading />;
  if (emp.error) return <ErrorBox error={emp.error} retry={emp.reload} />;
  const gapItems: Any[] = gap.data?.items || e.gaps?.items || [];
  return <div className="space-y-5">
    {back && <Btn variant="ghost" onClick={back}>← Back to People</Btn>}
    <Card><div className="flex flex-wrap justify-between gap-4">
      <div><h1 className="text-2xl font-bold text-ink">{e.full_name}</h1>
        <p className="text-sm text-slate-600 mt-1">{e.designation || 'Team member'}{e.department ? ` · ${e.department}` : ''} · {e.email}
          {e.years_experience != null ? ` · ${e.years_experience} yrs experience` : ''}</p>
        <p className="text-sm mt-1">Role they should match: <b>{e.job_role_name || 'Not set yet'}</b></p></div>
      <div className="text-right space-y-2"><Traffic score={gap.data?.alignment_score ?? e.alignment_score} light={gap.data?.traffic_light ?? e.traffic_light} />
        {canEdit && <div className="flex gap-2 justify-end flex-wrap">
          <Select aria-label="Assign role" value={e.job_role_id || ''} className="!w-auto"
            onChange={async (ev: Any) => act('role', () => patch(`/employees/${id}`, { job_role_id: ev.target.value ? Number(ev.target.value) : null }), 'Role updated')}>
            <option value="">Set role…</option>{roles.map((r: Any) => <option key={r.id} value={r.id}>{r.name}</option>)}</Select>
          <Btn variant="secondary" disabled={!!busy} onClick={() => act('gap', () => post(`/employees/${id}/gap-analysis`), 'Readiness re-checked')}>
            {busy === 'gap' ? 'Checking…' : '↻ Re-check readiness'}</Btn>
          <Btn variant="danger" onClick={async () => { if (confirm(`Archive ${e.full_name}? They will be hidden from the active list.`))
            await act('del', () => del(`/employees/${id}`), 'Person archived'); back?.(); }}>Archive</Btn>
        </div>}</div></div>
      {gap.data?.summary && <p className="mt-3 text-sm bg-slate-50 rounded-lg p-3">{typeof gap.data.summary === 'string' ? gap.data.summary : JSON.stringify(gap.data.summary)}</p>}
    </Card>

    {canEdit && <Card title="🤖 Let the assistant do the legwork"
      action={<Btn disabled={!!busy} onClick={async () => { const r = await act('wf', () => post(`/employees/${id}/agent-workflow`), 'Assistant finished — please review below'); if (r) setWorkflow(r); }}>
        {busy === 'wf' ? 'Working…' : '▶ Run full check'}</Btn>}>
      <p className="text-sm text-slate-600">Reads the resume, finds skills with evidence, compares them with the role, and drafts a training plan.
        You stay in control: nothing counts as confirmed until you approve it.</p>
      {workflow?.steps && <ol className="mt-3 space-y-2">{workflow.steps.map((s: Any, i: number) =>
        <li key={i} className="flex gap-2 text-sm"><span>{s.status === 'done' || s.status === 'completed' ? '✅' : s.status === 'waiting' || s.status === 'paused' ? '⏸️' : s.status === 'error' ? '❌' : '⏳'}</span>
          <span><b>{s.label || s.agent}</b>{s.detail ? <span className="text-slate-600"> — {s.detail}</span> : ''}</span></li>)}</ol>}
      {workflow?.status && String(workflow.status).match(/wait|paus|review/i) && <div className="mt-3 flex gap-2 items-center">
        <p className="text-sm text-amber-800">Paused for your approval of the skills below.</p>
        <Btn onClick={async () => { const ids = asList(skills.data).filter((s: Any) => s.verification_status !== 'rejected').map((s: Any) => s.id);
          const r = await act('resume', () => post(`/agent-runs/${workflow.workflow_id}/resume`, { approved_skill_ids: ids }), 'Approved — finishing up'); if (r) setWorkflow(r); }}>
          Approve listed skills & continue</Btn></div>}
      {!!asList(runs.data).length && <details className="mt-3 text-sm"><summary className="cursor-pointer text-brand-700 font-medium">Previous assistant runs</summary>
        <ul className="mt-2 space-y-1 text-slate-600">{asList(runs.data).map((r: Any, i: number) =>
          <li key={i}>{fmtDate(r.created_at)} — {r.status}{r.detail ? `: ${r.detail}` : ''}</li>)}</ul></details>}
    </Card>}

    <div className="grid lg:grid-cols-2 gap-5 items-start">
      <Card title="Skills and evidence">
        <p className="text-xs text-slate-500 mb-3">“Claimed” is what the resume suggests. “Confirmed” is what you have verified — only confirmed skills count toward readiness.</p>
        {skills.loading ? <Loading /> : asList(skills.data).length ? <ul className="space-y-3">
          {asList(skills.data).map((s: Any) => <li key={s.id} className="border border-slate-200 rounded-xl p-3">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="font-medium">{s.skill_name} {s.category && <Badge>{s.category}</Badge>}</p>
              <Badge tone={s.verification_status === 'confirmed' || s.verification_status === 'verified' ? 'green' : s.verification_status === 'rejected' ? 'red' : 'amber'}>
                {s.verification_status === 'confirmed' || s.verification_status === 'verified' ? '✓ Confirmed' : s.verification_status === 'rejected' ? 'Rejected' : '⏳ Needs your review'}</Badge></div>
            <p className="text-sm text-slate-600 mt-1">Claimed: <b>{lvl(s.claimed_level)}</b> · Confirmed: <b>{lvl(s.verified_level)}</b>
              {s.confidence != null ? ` · Confidence ${Math.round(s.confidence * (s.confidence <= 1 ? 100 : 1))}%` : ''}{s.source ? ` · Found in ${s.source}` : ''}</p>
            {s.evidence && <blockquote className="text-sm bg-slate-50 border-l-4 border-brand-100 rounded-r-lg p-2.5 mt-2 text-slate-700">“{s.evidence}”</blockquote>}
            {canEdit && s.verification_status !== 'rejected' && <div className="flex flex-wrap items-center gap-2 mt-3">
              <Select aria-label={`Confirmed level for ${s.skill_name}`} className="!w-auto"
                value={levels[s.id] ?? s.verified_level ?? s.claimed_level ?? 3}
                onChange={(ev: Any) => setLevels({ ...levels, [s.id]: Number(ev.target.value) })}>
                {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select>
              <Btn disabled={!!busy} onClick={() => act('rev', () => post(`/employees/${id}/skills/${s.id}/review`,
                { action: 'confirm', verified_level: levels[s.id] ?? s.verified_level ?? s.claimed_level ?? 3, tier: s.tier }), `${s.skill_name} confirmed ✓`)}>✓ Confirm</Btn>
              <Btn variant="secondary" disabled={!!busy} onClick={() => act('rev', () => post(`/employees/${id}/skills/${s.id}/review`, { action: 'reject' }), `${s.skill_name} rejected`)}>Reject</Btn>
            </div>}</li>)}</ul>
        : <Empty title="No skills found yet" hint="Paste a resume or upload a document, then run the full check." />}
      </Card>

      <div className="space-y-5">
        {canEdit && <Card title="Resume">
          {e.resume_text && <details className="mb-3"><summary className="cursor-pointer text-sm text-brand-700 font-medium">View saved resume text</summary>
            <pre className="whitespace-pre-wrap text-xs bg-slate-50 rounded-lg p-3 mt-2 max-h-56 overflow-auto">{e.resume_text}</pre></details>}
          <Textarea rows={5} placeholder="Paste resume text here…" value={paste} onChange={(ev: Any) => setPaste(ev.target.value)} aria-label="Paste resume text" />
          <div className="flex flex-wrap gap-2 mt-3">
            <Btn disabled={!!busy} onClick={async () => { const r = await act('ext', () => post(`/employees/${id}/extract`, paste ? { text: paste } : {}), 'Skills found — please review them');
              if (r?.engine) toast(`Checked using: ${r.engine}`); }}>{busy === 'ext' ? 'Reading…' : '🔎 Find skills in resume'}</Btn>
            <label className="inline-flex items-center rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium cursor-pointer hover:bg-slate-50">
              📎 Upload document
              <input type="file" className="hidden" accept=".pdf,.docx,.txt,.md" onChange={async (ev: Any) => {
                const f = ev.target.files?.[0]; if (!f) return; const fd = new FormData();
                fd.append('file', f); fd.append('employee_id', String(id));
                await act('doc', () => post('/documents/upload', fd), 'Document uploaded'); docs.reload(); }} /></label>
          </div>
          {!!asList(docs.data).length && <ul className="mt-3 text-sm space-y-1.5">{asList(docs.data).map((d: Any) =>
            <li key={d.id} className="flex justify-between gap-2"><span>📄 {d.filename}</span>
              <span className="text-slate-500">{d.status} · {fmtDate(d.created_at)}</span></li>)}</ul>}
        </Card>}

        <Card title="Gap check against the role">
          {gapItems.length ? <ul className="space-y-2.5">{gapItems.map((g: Any, i: number) => {
            const state = String(g.state || '');
            const icon = state.match(/met|no_gap|ok/i) ? '🟢' : state.match(/unknown|no_info|missing/i) ? '⚪' : state.match(/potential|unverified/i) ? '🟡' : '🔴';
            return <li key={i} className="text-sm border-b border-slate-100 pb-2.5">
              <p>{icon} <b>{g.skill_name}</b>{g.mandatory ? ' (must-have)' : ''} — needs {lvl(g.required_level)}, confirmed {lvl(g.verified_level)}
                {g.claimed_level ? `, claimed ${lvl(g.claimed_level)}` : ''}</p>
              {g.explanation && <p className="text-slate-600 mt-0.5">{g.explanation}</p>}</li>; })}</ul>
          : <Empty title="No gap check yet" hint="Set a role for this person, then re-check readiness." />}
          {!!asList(history.data).length && <div className="mt-4"><p className="text-sm font-medium mb-1">Readiness history</p>
            <ul className="text-sm text-slate-600 space-y-1">{asList(history.data).map((h: Any) =>
              <li key={h.id}>{fmtDate(h.created_at)} — {Math.round(h.alignment_score)}%</li>)}</ul></div>}
        </Card>

        <Card title="Training plan" action={canEdit ? <Btn variant="secondary" disabled={!!busy}
          onClick={() => act('plan', () => post(`/employees/${id}/learning-plans/generate`), 'Training plan created')}>Create plan</Btn> : null}>
          <PlanList plans={asList(plans.data)} canEdit={canEdit} reload={plans.reload} />
        </Card>

        <Card title="Assessments">
          {asList(assess.data).length ? <ul className="space-y-2 text-sm">{asList(assess.data).map((a: Any, i: number) =>
            <li key={i} className="flex justify-between gap-2"><span>{a.title || a.skill_name || 'Assessment'}</span>
              <Badge tone={a.status === 'completed' ? 'green' : 'amber'}>{a.score != null ? `${Math.round(a.score)}%` : a.status || 'Assigned'}</Badge></li>)}</ul>
          : <Empty title="No assessments yet" hint="Assign one from the Assessments page to verify a skill." />}
        </Card>
      </div>
    </div>
  </div>;
}

export function PlanList({ plans, canEdit, reload }: Any) {
  if (!plans.length) return <Empty title="No training plan yet" hint="Create one and it will target the biggest gaps first." />;
  return <div className="space-y-4">{plans.map((p: Any) => <div key={p.id} className="border border-slate-200 rounded-xl p-3">
    <div className="flex justify-between items-center gap-2 mb-2">
      <p className="font-medium text-sm">Plan <Badge tone={p.status === 'approved' ? 'green' : 'amber'}>{p.status}</Badge></p>
      {canEdit && p.status !== 'approved' && <Btn onClick={async () => { try { await post(`/learning-plans/${p.id}/approve`); toast('Plan approved ✓'); reload(); } catch (e) { errToast(e); } }}>Approve plan</Btn>}</div>
    <ol className="space-y-2.5">{(p.items || []).map((it: Any) => <li key={it.id} className="text-sm bg-slate-50 rounded-lg p-3">
      <p><b>{it.phase ? `${it.phase}: ` : ''}{it.title}</b> {it.skill_name && <Badge tone="blue">{it.skill_name}</Badge>}</p>
      {it.objective && <p className="text-slate-600 mt-0.5">Goal: {it.objective}</p>}
      <p className="text-slate-600">{it.resource_title ? `📚 ${it.resource_title} · ` : ''}{it.estimated_duration || ''}{it.difficulty ? ` · ${it.difficulty}` : ''}</p>
      {it.assignment && <p className="text-slate-600">✏️ Practice: {it.assignment}</p>}
      {it.completion_criteria && <p className="text-slate-600">Done when: {it.completion_criteria}</p>}
      {it.assessment_criteria && <p className="text-slate-600">Checked by: {it.assessment_criteria}</p>}
      <div className="flex items-center gap-2 mt-2"><Badge tone={it.status === 'completed' ? 'green' : it.status === 'in_progress' ? 'amber' : 'slate'}>{String(it.status || 'not started').replace('_', ' ')}</Badge>
        <Select aria-label="Update progress" className="!w-auto !py-1" value={it.status || 'not_started'}
          onChange={async (ev: Any) => { try { await patch(`/learning-plan-items/${it.id}`, { status: ev.target.value }); toast('Progress saved'); reload(); } catch (e) { errToast(e); } }}>
          <option value="not_started">Not started</option><option value="in_progress">In progress</option><option value="completed">Completed ✓</option></Select></div>
    </li>)}</ol></div>)}</div>;
}
