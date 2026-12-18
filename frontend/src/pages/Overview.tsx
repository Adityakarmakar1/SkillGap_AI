import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, LineChart, Line, Cell } from 'recharts';
import { get, type Any } from '../api';
import { Card, Loading, ErrorBox, Empty, useFetch, Bar, Badge, fmtDate, Btn } from '../ui';

const STEPS = [
  ['1', 'Add your people', 'Import a spreadsheet or add people one by one.'],
  ['2', 'Tell us what each role needs', 'Pick a ready-made role or set the skills yourself.'],
  ['3', 'Check the evidence', 'Review skills found in resumes — confirm what is true.'],
  ['4', 'Close the gaps', 'Get a training plan for each person and track progress.'],
];

export default function Overview({ go }: { go: (p: string, empId?: number) => void }) {
  const ov = useFetch(() => get('/dashboard/overview'));
  const trends = useFetch(() => get('/dashboard/trends'));
  const d: Any = ov.data || {};
  const stats = [
    ['👥 People', d.total_employees ?? '—', 'in your organisation'],
    ['🟢 Ready for their role', d.ready_count ?? '—', 'meeting role requirements'],
    ['📊 Average readiness', d.avg_alignment != null ? `${Math.round(d.avg_alignment)}%` : '—', 'across assessed people'],
    ['⏳ Waiting for your review', d.pending_reviews ?? '—', 'skills to confirm or reject'],
  ];
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-bold text-ink">Team Overview</h1>
      <p className="text-slate-600 text-sm mt-1">See who is ready for their role, where the biggest skill gaps are, and what needs your attention.</p></div>
    <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3" aria-label="How it works in four steps">
      {STEPS.map(([n, t, s]) => <div key={n} className="bg-brand-50 border border-brand-100 rounded-2xl p-4 flex gap-3">
        <span className="shrink-0 w-8 h-8 rounded-full bg-brand-600 text-white font-bold flex items-center justify-center">{n}</span>
        <div><p className="font-semibold text-ink text-sm">{t}</p><p className="text-xs text-slate-600 mt-0.5">{s}</p></div></div>)}
    </div>
    <ErrorBox error={ov.error} retry={ov.reload} />
    {ov.loading ? <Loading /> : <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map(([t, v, s]: Any) => <Card key={t}><p className="text-sm text-slate-600">{t}</p>
          <p className="text-3xl font-bold text-ink mt-1">{v}</p><p className="text-xs text-slate-500 mt-1">{s}</p></Card>)}
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Card title="Readiness by department">
          {d.department_readiness?.length ? <ResponsiveContainer width="100%" height={260}>
            <BarChart data={d.department_readiness}><CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="department" tick={{ fontSize: 12 }} /><YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: Any, _n: Any, p: Any) => [`${Math.round(v)}% (${p.payload.employees} people)`, 'Average readiness']} />
              <RBar dataKey="avg_alignment" radius={[6, 6, 0, 0]}>{d.department_readiness.map((x: Any, i: number) =>
                <Cell key={i} fill={x.avg_alignment >= 80 ? '#22c55e' : x.avg_alignment >= 55 ? '#f59e0b' : '#ef4444'} />)}</RBar>
            </BarChart></ResponsiveContainer>
          : <Empty hint="Add people and check them against a role to see department readiness." />}
        </Card>
        <Card title="Readiness over time">
          {trends.data?.points?.length > 1 ? <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trends.data.points}><CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={(v: string) => String(v).slice(0, 10)} />
              <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: Any) => [`${Math.round(v)}%`, 'Average readiness']} />
              <Line type="monotone" dataKey="avg_alignment" stroke="#2456c8" strokeWidth={2.5} dot={{ r: 3 }} /></LineChart>
          </ResponsiveContainer> : <Empty title="Not enough history yet" hint="As you re-check people over time, their progress will appear here." />}
        </Card>
        <Card title="🔴 Biggest skill gaps right now">
          {d.critical_gaps?.length ? <ul className="space-y-3">{d.critical_gaps.map((g: Any, i: number) => {
            const pct = g.total ? 100 - (g.employees_affected / g.total) * 100 : 0;
            return <li key={i}><div className="flex justify-between text-sm mb-1"><span className="font-medium">{g.skill_name}</span>
              <span className="text-slate-600">{g.employees_affected} of {g.total} people below the required level</span></div><Bar pct={pct} /></li>; })}
          </ul> : <Empty title="No critical gaps found 🎉" hint="Or nobody has been checked against a role yet." />}
          <Btn variant="ghost" className="mt-3" onClick={() => go('Skill Gaps')}>See all skill gaps →</Btn>
        </Card>
        <Card title="⚪ People we need more information about">
          {d.needs_assessment?.length ? <ul className="divide-y divide-slate-100">{d.needs_assessment.map((p: Any) =>
            <li key={p.id} className="py-2.5 flex items-center justify-between gap-3">
              <div><p className="font-medium text-sm">{p.full_name}</p><p className="text-xs text-slate-500">{p.reason}</p></div>
              <Btn variant="secondary" onClick={() => go('People', p.id)}>Open profile</Btn></li>)}</ul>
          : <Empty title="Everyone has enough information" />}
        </Card>
      </div>
      <Card title="Recent activity">
        {d.recent_activity?.length ? <ul className="space-y-2 text-sm">{d.recent_activity.map((a: Any, i: number) =>
          <li key={i} className="flex justify-between gap-3"><span>{a.label}</span><span className="text-slate-500 shrink-0">{fmtDate(a.created_at)}</span></li>)}</ul>
        : <Empty hint="Actions like imports, reviews and training plans will show up here." />}
        {!!d.pending_reviews && <div className="mt-4"><Badge tone="amber">{d.pending_reviews} skill(s) waiting for your review</Badge></div>}
      </Card>
    </>}
  </div>;
}
