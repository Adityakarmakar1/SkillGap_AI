import { BarChart, Bar as RBar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { get, type Any } from '../api';
import { Card, Loading, ErrorBox, Empty, useFetch, LEVELS } from '../ui';

export default function SkillGaps() {
  const { data, loading, error, reload } = useFetch(() => get('/dashboard/skill-gaps'));
  const heat: Any[] = data?.heatmap || [];
  const depts = [...new Set(heat.map(h => h.department))];
  const skills = [...new Set(heat.map(h => h.skill_name))];
  const cell = (s: string, dep: string) => heat.find(h => h.skill_name === s && h.department === dep);
  const dist = (data?.distribution || []).map((x: Any) => ({ ...x, name: LEVELS[x.level] || `Level ${x.level}` }));
  const colour = (pct: number) => pct >= 80 ? 'bg-green-100 text-green-900' : pct >= 55 ? 'bg-amber-100 text-amber-900' : 'bg-red-100 text-red-900';
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-bold text-ink">Skill Gaps</h1>
      <p className="text-slate-600 text-sm mt-1">Where your team stands against what each role needs. Numbers like <b>3/6</b> mean 3 of 6 people meet the required level.</p></div>
    <ErrorBox error={error} retry={reload} />
    {loading ? <Loading /> : <>
      <Card title="Who meets the requirement, by skill and department">
        {skills.length ? <div className="overflow-x-auto"><table className="w-full text-sm border-separate" style={{ borderSpacing: 4 }}>
          <thead><tr><th className="text-left p-2 text-slate-600 font-medium">Skill</th>
            {depts.map(d => <th key={d} className="p-2 text-slate-600 font-medium">{d}</th>)}</tr></thead>
          <tbody>{skills.map(s => <tr key={s}><td className="p-2 font-medium whitespace-nowrap">{s}</td>
            {depts.map(dep => { const c = cell(s, dep); return <td key={dep} className={`p-2 text-center rounded-lg font-medium ${c ? colour(c.pct) : 'bg-slate-100 text-slate-400'}`}>
              {c ? <>{c.met}/{c.total}<span className="block text-xs font-normal">{Math.round(c.pct)}%</span></> : '—'}</td>; })}</tr>)}</tbody>
        </table></div> : <Empty hint="Check people against a role first — results will appear here." />}
        <p className="text-xs text-slate-500 mt-3">🟢 80% or more meet the requirement · 🟡 55–79% · 🔴 below 55%</p>
      </Card>
      <Card title="How skill levels are spread across the team">
        {dist.length ? <ResponsiveContainer width="100%" height={280}>
          <BarChart data={dist}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} /><Tooltip formatter={(v: Any) => [v, 'Confirmed skills']} />
            <RBar dataKey="count" fill="#2456c8" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer>
        : <Empty hint="Confirmed skills will be counted here by level, from Beginner to Expert." />}
      </Card>
    </>}
  </div>;
}
