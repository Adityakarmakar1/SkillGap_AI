import { useCallback, useEffect, useState } from 'react';
import { get, post, getToken, setToken, type Any } from './api';
import { Btn, Loading, Badge, fmtDate, asList } from './ui';
import Auth from './pages/Auth';
import Overview from './pages/Overview';
import People, { EmployeeDetail } from './pages/People';
import SkillGaps from './pages/SkillGaps';
import { Training, Assessments, SkillsLibrary, Roles } from './pages/Manage';
import { Reports, Integrations, AgentActivity, HowItWorks, Settings } from './pages/Misc';

const NAV: [string, string][] = [
  ['🏠', 'Team Overview'], ['👥', 'People'], ['🎯', 'Skill Gaps'], ['📚', 'Training Plans'],
  ['📝', 'Assessments'], ['🧩', 'Skills Library'], ['💼', 'Role Requirements'], ['📊', 'Reports'],
  ['🔌', 'Integrations'], ['🤖', 'Agent Activity'], ['💡', 'How It Works'], ['⚙️', 'Settings'],
];
const EMPLOYEE_NAV = ['My Profile', 'Training Plans', 'Assessments', 'How It Works'];

function Toasts() {
  const [items, setItems] = useState<Any[]>([]);
  useEffect(() => {
    const h = (e: Any) => {
      const id = Date.now() + Math.random();
      setItems(x => [...x, { id, ...e.detail }]);
      setTimeout(() => setItems(x => x.filter(i => i.id !== id)), 4500);
    };
    window.addEventListener('sg-toast', h); return () => window.removeEventListener('sg-toast', h);
  }, []);
  return <div className="fixed bottom-4 right-4 z-[60] space-y-2 max-w-sm" aria-live="polite">
    {items.map(t => <div key={t.id} className={`rounded-xl px-4 py-3 text-sm shadow-lg text-white ${t.kind === 'err' ? 'bg-red-600' : 'bg-slate-900'}`}>
      {t.kind === 'err' ? '⚠️ ' : '✓ '}{t.msg}</div>)}</div>;
}

export default function App() {
  const [user, setUser] = useState<Any>(null);
  const [org, setOrg] = useState<Any>(null);
  const [checking, setChecking] = useState(!!getToken());
  const [page, setPage] = useState('Team Overview');
  const [openEmp, setOpenEmp] = useState<number | null>(null);
  const [menu, setMenu] = useState(false);
  const [notifs, setNotifs] = useState<Any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  const loadMe = useCallback(async () => {
    try { const r = await get('/auth/me'); setUser(r.user); setOrg(r.organization); }
    catch { setToken(''); setUser(null); } finally { setChecking(false); }
  }, []);
  useEffect(() => { if (getToken()) loadMe(); }, [loadMe]);
  useEffect(() => {
    const h = () => { setUser(null); setOrg(null); };
    window.addEventListener('sg-unauthorized', h); return () => window.removeEventListener('sg-unauthorized', h);
  }, []);
  const loadNotifs = useCallback(() => { get('/notifications').then(r => setNotifs(asList(r))).catch(() => {}); }, []);
  useEffect(() => { if (user) loadNotifs(); }, [user, page, loadNotifs]);

  if (checking) return <div className="min-h-screen flex items-center justify-center"><Loading text="Signing you in…" /></div>;
  if (!user) return <><Auth onAuth={r => { setToken(r.token); setUser(r.user); setOrg(r.organization); }} /><Toasts /></>;

  const isEmployee = user.role === 'employee';
  const nav = isEmployee ? EMPLOYEE_NAV.map(p => [p === 'My Profile' ? '👤' : p === 'Training Plans' ? '📚' : p === 'Assessments' ? '📝' : '💡', p] as [string, string]) : NAV;
  const current = isEmployee && !EMPLOYEE_NAV.includes(page) ? 'My Profile' : page;
  const go = (p: string, empId?: number) => { setPage(p); if (empId) setOpenEmp(empId); setMenu(false); };
  const unread = notifs.filter(n => !n.is_read).length;
  const myEmpId = user.employee_id ?? user.id;

  const sidebar = <div className="flex flex-col h-full">
    <div className="px-5 py-5 border-b border-slate-200">
      <p className="text-xl font-bold text-ink">🎯 SkillGap AI</p>
      <p className="text-xs text-slate-500 mt-0.5 truncate">{org?.name || 'Your organisation'}</p></div>
    <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Main">
      {nav.map(([icon, label]) => <button key={label} onClick={() => go(label)} aria-current={current === label ? 'page' : undefined}
        className={`w-full text-left rounded-lg px-3 py-2.5 text-sm font-medium transition ${current === label
          ? 'bg-brand-600 text-white' : 'text-slate-700 hover:bg-slate-100'}`}>
        <span className="mr-2" aria-hidden>{icon}</span>{label}</button>)}
    </nav>
    <div className="p-4 border-t border-slate-200 text-sm">
      <p className="font-medium text-ink truncate">{user.name}</p>
      <p className="text-xs text-slate-500 truncate">{user.email}</p>
      <div className="flex items-center justify-between mt-2"><Badge tone="blue">{user.role}</Badge>
        <Btn variant="ghost" onClick={() => { setToken(''); setUser(null); setOrg(null); setPage('Team Overview'); }}>Sign out</Btn></div>
    </div></div>;

  return <div className="min-h-screen bg-slate-50 lg:flex">
    <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">{sidebar}</aside>
    {menu && <div className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden" onClick={() => setMenu(false)}>
      <aside className="w-64 bg-white h-full" onClick={e => e.stopPropagation()}>{sidebar}</aside></div>}
    <div className="flex-1 min-w-0">
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
        <button className="lg:hidden text-xl px-2" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
        <p className="font-semibold text-ink lg:hidden">🎯 SkillGap AI</p>
        <p className="hidden lg:block text-sm text-slate-500">{org?.name}</p>
        <div className="relative">
          <button aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="relative text-xl px-2 py-1 rounded-lg hover:bg-slate-100"
            onClick={() => { setShowNotifs(!showNotifs); loadNotifs(); }}>🔔
            {!!unread && <span className="absolute -top-0.5 -right-0.5 bg-red-600 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">{unread}</span>}</button>
          {showNotifs && <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-40">
            <p className="font-semibold text-sm mb-2">Notifications</p>
            {notifs.length ? <ul className="space-y-2 max-h-80 overflow-auto">{notifs.map(n =>
              <li key={n.id} className={`text-sm rounded-lg p-2.5 ${n.is_read ? 'bg-slate-50' : 'bg-brand-50'}`}>
                <p className="font-medium">{n.title}</p><p className="text-slate-600">{n.body}</p>
                <p className="text-xs text-slate-500 mt-1">{fmtDate(n.created_at)}
                  {!n.is_read && <button className="text-brand-700 underline ml-2" onClick={async () => {
                    await post(`/notifications/${n.id}/read`).catch(() => {}); loadNotifs(); }}>Mark read</button>}</p></li>)}</ul>
            : <p className="text-sm text-slate-500">Nothing new. 🎉</p>}
          </div>}
        </div>
      </header>
      <main className="px-4 sm:px-6 py-6 max-w-7xl mx-auto w-full">
        {current === 'Team Overview' && <Overview go={go} />}
        {current === 'People' && <People user={user} openId={openEmp} clearOpen={() => setOpenEmp(null)} />}
        {current === 'My Profile' && <div className="space-y-4">
          <div><h1 className="text-2xl font-bold text-ink">My Profile</h1>
            <p className="text-slate-600 text-sm mt-1">Your confirmed skills, gaps and training plan.</p></div>
          <EmployeeDetail id={myEmpId} user={user} /></div>}
        {current === 'Skill Gaps' && <SkillGaps />}
        {current === 'Training Plans' && <Training user={user} />}
        {current === 'Assessments' && <Assessments user={user} />}
        {current === 'Skills Library' && <SkillsLibrary />}
        {current === 'Role Requirements' && <Roles />}
        {current === 'Reports' && <Reports />}
        {current === 'Integrations' && <Integrations />}
        {current === 'Agent Activity' && <AgentActivity />}
        {current === 'How It Works' && <HowItWorks />}
        {current === 'Settings' && <Settings user={user} org={org} refreshOrg={loadMe} />}
      </main>
      <footer className="px-6 pb-6 text-xs text-slate-400 max-w-7xl mx-auto">
        SkillGap AI — confirmed skills only count toward readiness; unknown never means lacking.</footer>
    </div>
    <Toasts />
  </div>;
}
