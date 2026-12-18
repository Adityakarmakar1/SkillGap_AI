import { useState } from 'react';
import { get, post, put, toast, errToast, type Any } from '../api';
import { Card, Btn, Input, Select, Field, Modal, Loading, ErrorBox, Empty, Badge, useFetch, asList, LEVELS, Textarea } from '../ui';
import { PlanList } from './People';

const Head = ({ t, s }: Any) => <div><h1 className="text-2xl font-bold text-ink">{t}</h1><p className="text-slate-600 text-sm mt-1">{s}</p></div>;

/* Training Plans: pick a person + learning resources */
export function Training({ user }: Any) {
  const emps = useFetch(() => get('/employees'));
  const res = useFetch(() => get('/learning-resources').catch(() => []));
  const [sel, setSel] = useState(user.role==='employee' ? String(user.employee_id ?? user.id) : ''); const [showRes, setShowRes] = useState(false);
  const plans = useFetch(() => sel ? get(`/employees/${sel}/learning-plans`) : Promise.resolve([]), [sel]);
  return <div className="space-y-5"><Head t="Training Plans" s="Personal learning plans that target each person's biggest gaps first, plus your library of courses and resources." />
    <Card title="View a person's plan">
      {user.role !== 'employee' && <Select value={sel} onChange={(e: Any) => setSel(e.target.value)} aria-label="Choose a person">
        <option value="">Choose a person…</option>{asList(emps.data).map((e: Any) => <option key={e.id} value={e.id}>{e.full_name}{e.department ? ` (${e.department})` : ''}</option>)}</Select>}
      {sel && <div className="mt-4">{plans.loading ? <Loading /> : <PlanList plans={asList(plans.data)} canEdit={user.role !== 'employee'} reload={plans.reload} />}</div>}
      {!sel && <Empty hint="Plans are created from a person's profile, based on their confirmed gaps." />}
    </Card>
    <Card title="Learning resources" action={<Btn onClick={() => setShowRes(true)}>+ Add resource</Btn>}>
      {res.loading ? <Loading /> : asList(res.data).length ? <ul className="grid sm:grid-cols-2 gap-3">
        {asList(res.data).map((r: Any) => <li key={r.id} className="border border-slate-200 rounded-xl p-3 text-sm">
          <p className="font-medium">{r.url ? <a className="text-brand-700 underline" href={r.url} target="_blank" rel="noreferrer">{r.title}</a> : r.title}</p>
          <p className="text-slate-600 mt-1">{r.skill_name && <Badge tone="blue">{r.skill_name}</Badge>} {r.type} · {r.duration} · {r.difficulty}</p></li>)}</ul>
      : <Empty title="No resources yet" hint="Add courses, videos or reading that plans can recommend." />}
    </Card>
    {showRes && <SimpleForm title="Add a learning resource" close={() => setShowRes(false)}
      fields={[['title', 'Title *'], ['skill_name', 'Skill it teaches *'], ['type', 'Type (course, video, book…)'], ['duration', 'Duration (e.g. 4 hours)'], ['difficulty', 'Difficulty'], ['url', 'Link (optional)']]}
      submit={async (f: Any) => { await post('/learning-resources', f); toast('Resource added'); res.reload(); }} />}
  </div>;
}

export function SimpleForm({ title, fields, submit, close, initial = {} }: Any) {
  const [f, setF] = useState<Any>(initial); const [busy, setBusy] = useState(false);
  return <Modal title={title} onClose={close}><form className="space-y-3" onSubmit={async e => {
    e.preventDefault(); setBusy(true); try { await submit(f); close(); } catch (err) { errToast(err); } finally { setBusy(false); } }}>
    {fields.map(([k, label, type]: Any) => <Field key={k} label={label}>
      {type === 'textarea' ? <Textarea rows={3} value={f[k] || ''} onChange={(e: Any) => setF({ ...f, [k]: e.target.value })} />
      : type === 'level' ? <Select value={f[k] ?? 3} onChange={(e: Any) => setF({ ...f, [k]: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select>
      : <Input required={label.includes('*')} type={type || 'text'} value={f[k] || ''} onChange={(e: Any) => setF({ ...f, [k]: e.target.value })} />}</Field>)}
    <div className="flex justify-end gap-2 pt-1"><Btn variant="secondary" onClick={close}>Cancel</Btn>
      <Btn type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save'}</Btn></div></form></Modal>;
}

/* Assessments */
export function Assessments({ user }: Any) {
  const list = useFetch(() => get('/assessments'));
  const emps = useFetch(() => get('/employees').catch(() => []));
  const [create, setCreate] = useState(false); const [assign, setAssign] = useState<Any>(null);
  const [attempt, setAttempt] = useState<Any>(null); const [answers, setAnswers] = useState<Any>({});
  const [result, setResult] = useState<Any>(null);
  const startAttempt = async (attemptId: number) => {
    try { setAttempt(await get(`/assessment-attempts/${attemptId}`)); setAnswers({}); setResult(null); } catch (e) { errToast(e); }
  };
  return <div className="space-y-5"><Head t="Assessments" s="Short checks that verify a skill fairly — multiple-choice and real-work scenarios. Open answers are flagged for a human to review." />
    <Card title="Available assessments" action={user.role !== 'employee' && <Btn onClick={() => setCreate(true)}>+ Create assessment</Btn>}>
      <ErrorBox error={list.error} retry={list.reload} />
      {list.loading ? <Loading /> : asList(list.data).length ? <ul className="grid sm:grid-cols-2 gap-3">
        {asList(list.data).map((a: Any) => <li key={a.id} className="border border-slate-200 rounded-xl p-4">
          <p className="font-medium">{a.title}</p>
          <p className="text-sm text-slate-600 mt-1">{a.skill_name} · {LEVELS[a.level] || a.level} · {a.question_count} questions</p>
          {user.role !== 'employee' && <Btn variant="secondary" className="mt-3" onClick={() => setAssign(a)}>Assign to someone</Btn>}
        </li>)}</ul> : <Empty title="No assessments yet" hint="Create one to verify a skill instead of guessing." />}
    </Card>
    {assign && <Modal title={`Assign “${assign.title}”`} onClose={() => setAssign(null)}>
      <p className="text-sm text-slate-600 mb-3">Choose who should take it. You can also open it straight away to try it yourself.</p>
      <div className="space-y-2 max-h-72 overflow-auto">{asList(emps.data).map((e: Any) =>
        <div key={e.id} className="flex justify-between items-center border border-slate-200 rounded-lg px-3 py-2 text-sm">
          <span>{e.full_name}</span><Btn onClick={async () => { try {
            const r = await post(`/assessments/${assign.id}/assign`, { employee_id: e.id });
            toast(`Assigned to ${e.full_name}`); setAssign(null); if (r.attempt_id) startAttempt(r.attempt_id);
          } catch (err) { errToast(err); } }}>Assign</Btn></div>)}</div></Modal>}
    {attempt && <Modal title={attempt.title || 'Assessment'} wide onClose={() => setAttempt(null)}>
      {result ? <div className="text-center py-4"><p className="text-4xl">{result.score >= 70 ? '🎉' : '📚'}</p>
        <p className="text-2xl font-bold mt-2">{Math.round(result.score)}%</p>
        <p className="text-sm text-slate-600 mt-1">{result.feedback || ''}</p>
        {result.needs_human_review && <p className="mt-2"><Badge tone="amber">Some answers need a human to review them</Badge></p>}
        <Btn className="mt-4" onClick={() => setAttempt(null)}>Done</Btn></div>
      : <form className="space-y-5" onSubmit={async e => { e.preventDefault();
          try { setResult(await post(`/assessment-attempts/${attempt.id}/submit`, { answers })); } catch (err) { errToast(err); } }}>
        {(attempt.questions || []).map((q: Any, i: number) => <fieldset key={q.id}>
          <legend className="font-medium text-sm">{i + 1}. {q.prompt} <Badge>{q.type === 'mcq' ? 'Choose one' : 'Scenario'}</Badge></legend>
          {q.type === 'mcq' && q.options?.length ? <div className="mt-2 space-y-1.5">
            {q.options.map((o: string, oi: number) => <label key={oi} className="flex gap-2 items-center text-sm bg-slate-50 rounded-lg px-3 py-2 cursor-pointer">
              <input type="radio" name={`q${q.id}`} checked={answers[q.id] === oi} onChange={() => setAnswers({ ...answers, [q.id]: oi })} />{o}</label>)}</div>
          : <Textarea rows={4} className="mt-2" placeholder="Write your answer…" value={answers[q.id] || ''}
              onChange={(e: Any) => setAnswers({ ...answers, [q.id]: e.target.value })} />}
        </fieldset>)}
        <div className="flex justify-end"><Btn type="submit">Submit answers</Btn></div></form>}
    </Modal>}
    {create && <CreateAssessment close={() => setCreate(false)} done={() => { setCreate(false); list.reload(); }} />}
  </div>;
}

function CreateAssessment({ close, done }: Any) {
  const [f, setF] = useState<Any>({ title: '', skill_name: '', level: 3 });
  const [qs, setQs] = useState<Any[]>([{ type: 'mcq', prompt: '', options: ['', '', '', ''], correct_index: 0, rubric: '' }]);
  const setQ = (i: number, patch: Any) => setQs(qs.map((q, j) => j === i ? { ...q, ...patch } : q));
  return <Modal title="Create an assessment" wide onClose={close}>
    <form className="space-y-4" onSubmit={async e => { e.preventDefault();
      try { await post('/assessments', { ...f, level: Number(f.level), questions: qs }); toast('Assessment created'); done(); }
      catch (err) { errToast(err); } }}>
      <div className="grid sm:grid-cols-3 gap-3">
        <Field label="Title *"><Input required value={f.title} onChange={(e: Any) => setF({ ...f, title: e.target.value })} placeholder="e.g. SQL basics check" /></Field>
        <Field label="Skill *"><Input required value={f.skill_name} onChange={(e: Any) => setF({ ...f, skill_name: e.target.value })} /></Field>
        <Field label="Level"><Select value={f.level} onChange={(e: Any) => setF({ ...f, level: e.target.value })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field></div>
      {qs.map((q, i) => <div key={i} className="border border-slate-200 rounded-xl p-3 space-y-2">
        <div className="flex gap-2 items-center"><b className="text-sm">Question {i + 1}</b>
          <Select className="!w-auto" value={q.type} onChange={(e: Any) => setQ(i, { type: e.target.value })}>
            <option value="mcq">Multiple choice</option><option value="scenario">Scenario (written answer)</option></Select>
          {qs.length > 1 && <Btn variant="ghost" onClick={() => setQs(qs.filter((_, j) => j !== i))}>Remove</Btn>}</div>
        <Input required placeholder="Question…" value={q.prompt} onChange={(e: Any) => setQ(i, { prompt: e.target.value })} />
        {q.type === 'mcq' ? q.options.map((o: string, oi: number) =>
          <label key={oi} className="flex gap-2 items-center text-sm">
            <input type="radio" name={`correct${i}`} checked={q.correct_index === oi} onChange={() => setQ(i, { correct_index: oi })} title="Correct answer" />
            <Input placeholder={`Option ${oi + 1}${oi === q.correct_index ? ' (correct ✓)' : ''}`} value={o}
              onChange={(e: Any) => setQ(i, { options: q.options.map((x: string, j: number) => j === oi ? e.target.value : x) })} /></label>)
        : <Textarea rows={2} placeholder="What a good answer should cover (marking guide)…" value={q.rubric}
            onChange={(e: Any) => setQ(i, { rubric: e.target.value })} />}
      </div>)}
      <Btn variant="secondary" onClick={() => setQs([...qs, { type: 'mcq', prompt: '', options: ['', '', '', ''], correct_index: 0, rubric: '' }])}>+ Add question</Btn>
      <div className="flex justify-end gap-2"><Btn variant="secondary" onClick={close}>Cancel</Btn><Btn type="submit">Create assessment</Btn></div>
    </form></Modal>;
}

/* Skills Library */
export function SkillsLibrary() {
  const skills = useFetch(() => get('/skills'));
  const cats = useFetch(() => get('/skill-categories').catch(() => []));
  const [q, setQ] = useState(''); const [add, setAdd] = useState(false); const [addCat, setAddCat] = useState(false);
  const rows = asList(skills.data).filter((s: Any) => !q || `${s.name} ${s.category}`.toLowerCase().includes(q.toLowerCase()));
  const grouped: Any = {}; rows.forEach((s: Any) => { (grouped[s.category || 'Other'] ||= []).push(s); });
  return <div className="space-y-5"><Head t="Skills Library" s="The shared list of skills your organisation tracks, grouped by category. “Also called” names help us spot the same skill written differently on resumes." />
    <div className="flex flex-wrap gap-2"><Input className="max-w-xs" placeholder="🔍 Search skills…" value={q} onChange={(e: Any) => setQ(e.target.value)} />
      <Btn variant="secondary" onClick={() => setAddCat(true)}>+ Category</Btn><Btn onClick={() => setAdd(true)}>+ Add skill</Btn></div>
    <ErrorBox error={skills.error} retry={skills.reload} />
    {skills.loading ? <Loading /> : rows.length ? Object.entries(grouped).map(([cat, items]: Any) =>
      <Card key={cat} title={cat}><ul className="grid sm:grid-cols-2 gap-3">{items.map((s: Any) =>
        <li key={s.id} className="border border-slate-200 rounded-xl p-3 text-sm"><p className="font-medium">{s.name}</p>
          {s.description && <p className="text-slate-600 mt-0.5">{s.description}</p>}
          {!!s.aliases?.length && <p className="text-xs text-slate-500 mt-1">Also called: {Array.isArray(s.aliases) ? s.aliases.join(', ') : s.aliases}</p>}</li>)}</ul></Card>)
    : <Card><Empty title="No skills found" hint="Add the skills that matter for your roles." /></Card>}
    {add && <SimpleForm title="Add a skill" close={() => setAdd(false)}
      fields={[['name', 'Skill name *'], ['category', 'Category'], ['description', 'What it means (plain words)', 'textarea']]}
      submit={async (f: Any) => { await post('/skills', { ...f, aliases: [] }); toast('Skill added'); skills.reload(); }} />}
    {addCat && <SimpleForm title="Add a category" close={() => setAddCat(false)} fields={[['name', 'Category name *']]}
      submit={async (f: Any) => { await post('/skill-categories', f); toast('Category added'); cats.reload(); }} />}
  </div>;
}

/* Role Requirements */
export function Roles() {
  const roles = useFetch(() => get('/job-roles'));
  const templates = useFetch(() => get('/role-templates').catch(() => []));
  const skills = useFetch(() => get('/skills').catch(() => []));
  const [add, setAdd] = useState(false); const [edit, setEdit] = useState<Any>(null);
  const [versions, setVersions] = useState<Any>(null);
  return <div className="space-y-5"><Head t="Role Requirements" s="What each role needs: the skills, the level expected, and which ones are must-haves. People are checked against these." />
    <Card title="Start from a ready-made role">
      {templates.loading ? <Loading /> : asList(templates.data).length ? <ul className="grid sm:grid-cols-2 gap-3">
        {asList(templates.data).map((t: Any) => <li key={t.key} className="border border-slate-200 rounded-xl p-4 text-sm">
          <p className="font-medium">{t.name}</p><p className="text-slate-600 mt-0.5">{t.description}</p>
          <p className="text-xs text-slate-500 mt-1">{t.competencies?.length || 0} skills included</p>
          <Btn variant="secondary" className="mt-3" onClick={async () => { try {
            await post(`/role-templates/${t.key}/apply`); toast(`“${t.name}” added to your roles`); roles.reload();
          } catch (e) { errToast(e); } }}>Use this role</Btn></li>)}</ul>
      : <Empty title="No ready-made roles available" />}
    </Card>
    <Card title="Your roles" action={<Btn onClick={() => setAdd(true)}>+ Create role</Btn>}>
      <ErrorBox error={roles.error} retry={roles.reload} />
      {roles.loading ? <Loading /> : asList(roles.data).length ? <ul className="divide-y divide-slate-100">
        {asList(roles.data).map((r: Any) => <li key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
          <div><p className="font-medium">{r.name} <Badge>version {r.version ?? 1}</Badge></p>
            <p className="text-sm text-slate-600">{r.description || ''} · {r.competency_count ?? 0} required skills</p></div>
          <div className="flex gap-2 flex-wrap">
            <Btn variant="secondary" onClick={() => setEdit(r)}>Edit requirements</Btn>
            <Btn variant="secondary" onClick={async () => { try { await post(`/job-roles/${r.id}/clone`); toast('Role copied'); roles.reload(); } catch (e) { errToast(e); } }}>Copy</Btn>
            <Btn variant="ghost" onClick={async () => { try { setVersions({ role: r, rows: asList(await get(`/job-roles/${r.id}/versions`)) }); } catch (e) { errToast(e); } }}>History</Btn>
          </div></li>)}</ul> : <Empty title="No roles yet" hint="Use a ready-made role above, or create your own." />}
    </Card>
    {add && <SimpleForm title="Create a role" close={() => setAdd(false)}
      fields={[['name', 'Role name *'], ['description', 'What this role does', 'textarea']]}
      submit={async (f: Any) => { await post('/job-roles', f); toast('Role created — now add its required skills'); roles.reload(); }} />}
    {edit && <EditCompetencies role={edit} skills={asList(skills.data)} close={() => setEdit(null)} done={() => { setEdit(null); roles.reload(); }} />}
    {versions && <Modal title={`History — ${versions.role.name}`} onClose={() => setVersions(null)}>
      {versions.rows.length ? <ul className="space-y-2 text-sm">{versions.rows.map((v: Any, i: number) =>
        <li key={i} className="border-b border-slate-100 pb-2">Version {v.version ?? i + 1}{v.created_at ? ` · ${new Date(v.created_at).toLocaleString()}` : ''}
          {v.note ? <span className="text-slate-600"> — {v.note}</span> : ''}</li>)}</ul>
      : <Empty title="No earlier versions" />}</Modal>}
  </div>;
}

function EditCompetencies({ role, skills, close, done }: Any) {
  const cur = useFetch(() => get(`/job-roles/${role.id}/competencies`));
  const [rows, setRows] = useState<Any[] | null>(null);
  const data = rows ?? asList(cur.data).map((c: Any) => ({ skill_id: c.skill_id, skill_name: c.skill_name, required_level: c.required_level ?? 3, weight: c.weight ?? 1, mandatory: !!c.mandatory, min_level: c.min_level ?? 1 }));
  const set = (i: number, p: Any) => setRows(data.map((r, j) => j === i ? { ...r, ...p } : r));
  return <Modal title={`What “${role.name}” needs`} wide onClose={close}>
    {cur.loading ? <Loading /> : <div className="space-y-3">
      <p className="text-sm text-slate-600">Add each required skill, the level expected, and tick <b>must-have</b> for skills nobody can do the job without.</p>
      {data.map((r, i) => <div key={i} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-end border border-slate-200 rounded-xl p-3">
        <Field label="Skill"><Select value={r.skill_id || ''} onChange={(e: Any) => { const s = skills.find((x: Any) => x.id === Number(e.target.value));
          set(i, { skill_id: Number(e.target.value), skill_name: s?.name }); }}>
          <option value="">Choose…</option>{skills.map((s: Any) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Level needed"><Select value={r.required_level} onChange={(e: Any) => set(i, { required_level: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field>
        <Field label="Minimum acceptable"><Select value={r.min_level} onChange={(e: Any) => set(i, { min_level: Number(e.target.value) })}>
          {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{LEVELS[n]}</option>)}</Select></Field>
        <Field label="Importance (1–5)"><Input type="number" min="1" max="5" value={r.weight} onChange={(e: Any) => set(i, { weight: Number(e.target.value) })} /></Field>
        <label className="flex items-center gap-2 text-sm pb-2"><input type="checkbox" checked={r.mandatory}
          onChange={e => set(i, { mandatory: e.target.checked })} /> Must-have</label>
        <Btn variant="ghost" onClick={() => setRows(data.filter((_, j) => j !== i))}>Remove</Btn></div>)}
      <Btn variant="secondary" onClick={() => setRows([...data, { skill_id: '', required_level: 3, weight: 1, mandatory: false, min_level: 1 }])}>+ Add required skill</Btn>
      <div className="flex justify-end gap-2 pt-2"><Btn variant="secondary" onClick={close}>Cancel</Btn>
        <Btn onClick={async () => { try { await put(`/job-roles/${role.id}/competencies`, { competencies: data.filter(r => r.skill_id) });
          toast('Role requirements saved'); done(); } catch (e) { errToast(e); } }}>Save requirements</Btn></div>
    </div>}</Modal>;
}
