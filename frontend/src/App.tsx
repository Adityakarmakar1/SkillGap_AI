import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post, getToken, setToken, type Any } from './api';
import { Loading, fmtDate, asList, type NavParams } from './ui';
import Auth from './pages/Auth';
import Overview from './pages/Overview';
import People, { EmployeeDetail } from './pages/People';
import SkillGaps from './pages/SkillGaps';
import { Training, Assessments, SkillsLibrary, Roles } from './pages/Manage';
import { Reports, Integrations, HowItWorks, Settings } from './pages/Misc';
import AgentActivity from './pages/AgentActivity';
import './shell.css';
import ThemeToggle from './ThemeToggle';

const ic = (d: Any) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{d}</svg>;
const ICONS: Any = {
  'Team Overview': ic(<><path d="m4 11 8-7 8 7v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20Z" /><path d="M9.5 21v-6h5v6" /></>),
  'People': ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2" /></>),
  'Skill Gaps': ic(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.3" fill="currentColor" /></>),
  'Training Plans': ic(<><path d="M12 4 22 9l-10 5L2 9Z" /><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5" /></>),
  'Assessments': ic(<><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5V3h6v1.5M9 12l2 2 4-4.5" /></>),
  'Skills Library': ic(<><path d="m12 3 9 5-9 5-9-5Z" /><path d="m3 13 9 5 9-5" /></>),
  'Role Requirements': ic(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" /></>),
  'Reports': ic(<path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />),
  'Integrations': ic(<><circle cx="6" cy="6" r="2.6" /><circle cx="18" cy="18" r="2.6" /><path d="M8.2 7.8 15.8 16.2M18 5.5v4M5.5 18h4" /></>),
  'Agent Activity': ic(<><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 8V4M8.5 13.5h.01M15.5 13.5h.01M9.5 16.5h5" /><circle cx="12" cy="3.4" r="1" fill="currentColor" /></>),
  'How It Works': ic(<><circle cx="12" cy="12" r="9" /><path d="m10 8.5 6 3.5-6 3.5Z" /></>),
  'Settings': ic(<><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>),
  'My Profile': ic(<><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-3.6 4.5-5 8-5s6.5 1.4 8 5" /></>),
};
const NAV = ['Team Overview', 'People', 'Skill Gaps', 'Training Plans', 'Assessments', 'Skills Library',
  'Role Requirements', 'Reports', 'Integrations', 'Agent Activity', 'How It Works', 'Settings'];
const EMPLOYEE_NAV = ['My Profile', 'Training Plans', 'Assessments', 'How It Works'];
const ROLE_LABEL: Any = { super_admin: 'Super Admin', org_admin: 'Organisation Admin', hr_manager: 'HR Manager',
  department_manager: 'Department Manager', employee: 'Employee' };
const initials = (n: string) => (n || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const LOGO = <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden><defs>
  <linearGradient id="sgShellLogo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8" />
  <stop offset=".55" stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
  <path fill="url(#sgShellLogo)" d="M24 3 42 15v7L29 12.6 15 22l9 6.2L37 19v7L24 35 6 23v-7L19 5.6Z" opacity=".95" />
  <path fill="url(#sgShellLogo)" d="M24 45 6 33v-7l13 9.4L33 26l-9-6.2L11 29v-7l13-9 18 12v7L29 42.4Z" opacity=".8" /></svg>;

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
  const [navParams, setNavParams] = useState<NavParams>({});
  const [menu, setMenu] = useState(false);
  const [notifs, setNotifs] = useState<Any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Any[]>([]);
  const searchTimer = useRef<Any>(null);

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
  const nav = isEmployee ? EMPLOYEE_NAV : NAV;
  const current = isEmployee && !EMPLOYEE_NAV.includes(page) ? 'My Profile' : page;
  const go = (p: string, params?: NavParams | number) => { const pr: NavParams = typeof params === 'number' ? { empId: params } : (params || {}); setPage(p); setNavParams(pr); if (pr.empId) setOpenEmp(pr.empId); setMenu(false); setResults([]); setQuery(''); window.scrollTo({ top: 0 }); };
  const unread = notifs.filter(n => !n.is_read).length;
  const myEmpId = user.employee_id ?? user.id;
  const roleLabel = ROLE_LABEL[user.role] || user.role;
  const signOut = () => { setToken(''); setUser(null); setOrg(null); setPage('Team Overview'); };
  const onSearch = (q: string) => {
    setQuery(q); clearTimeout(searchTimer.current);
    if (q.trim().length < 2) { setResults([]); return; }
    searchTimer.current = setTimeout(() =>
      get(`/employees?q=${encodeURIComponent(q.trim())}`).then(r => setResults(asList(r).slice(0, 6))).catch(() => setResults([])), 250);
  };

  return <div className="sg-appshell">
    {menu && <div className="sg-scrim" onClick={() => setMenu(false)} />}
    <aside className={`sg-side ${menu ? 'open' : ''}`}>
      <div className="sg-brand sg-clickable" role="link" tabIndex={0} aria-label="Go to Team Overview" onClick={() => go(isEmployee ? 'My Profile' : 'Team Overview')} onKeyDown={e => { if (e.key === 'Enter') go(isEmployee ? 'My Profile' : 'Team Overview'); }}>{LOGO}<div><b>SkillGap AI</b><small>Workforce Skill Intelligence</small></div></div>
      <button className="sg-orgpill" onClick={() => go(isEmployee ? 'My Profile' : 'Settings', { section: 'organisation' })} title="Organisation settings">
        {ic(<><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-3h4v3" /></>)}
        <span>{org?.name || 'Your organisation'}</span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <nav className="sg-nav" aria-label="Main">
        {nav.map((label, i) => <button key={label} onClick={() => go(label)} aria-current={current === label ? 'page' : undefined}
          className={current === label ? 'on' : ''} style={{ animationDelay: `${i * 45}ms` }}>{ICONS[label]}{label}</button>)}
      </nav>
      <svg className="sg-wave" viewBox="0 0 248 150" preserveAspectRatio="none" aria-hidden>
        <path d="M0 95 C 60 55, 110 130, 170 90 S 240 60, 248 75 L248 150 L0 150Z" fill="rgba(168,85,247,.28)" />
        <path d="M0 115 C 70 80, 130 145, 190 110 S 245 90, 248 100 L248 150 L0 150Z" fill="rgba(124,58,237,.4)" />
        <path d="M0 95 C 60 55, 110 130, 170 90 S 240 60, 248 75" fill="none" stroke="#e879f9" strokeWidth="2" opacity=".8" /></svg>
      <div className="sg-usercard">
        <span className="sg-ava">{initials(roleLabel)}</span>
        <div style={{ minWidth: 0 }}><b>{roleLabel}</b><small>{user.email}</small></div>
        <button className="sg-signout" aria-label="Sign out" title="Sign out" onClick={signOut}>
          {ic(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h11" /></>)}</button>
      </div>
    </aside>

    <div className="sg-main">
      <header className="sg-top">
        <button className="sg-burger" aria-label="Open menu" onClick={() => setMenu(true)}>☰</button>
        <button className="sg-org" onClick={() => go(isEmployee ? 'My Profile' : 'Settings', { section: 'organisation' })} title="Organisation settings">
          {ic(<><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-3h4v3" /></>)}
          <span>{org?.name || 'Your organisation'}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {!isEmployee && <div className="sg-search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={query} onChange={e => onSearch(e.target.value)} placeholder="Search people, skills, roles..."
            aria-label="Search people" onBlur={() => setTimeout(() => setResults([]), 180)} />
          {!!results.length && <div className="sg-results">{results.map((p: Any) =>
            <button key={p.id} onMouseDown={() => go('People', p.id)}>
              <span className="sg-ava" style={{ width: 32, height: 32, fontSize: 11 }}>{initials(p.full_name)}</span>
              <span>{p.full_name}<small>{[p.designation || p.job_role_name, p.department].filter(Boolean).join(' · ')}</small></span>
            </button>)}</div>}
        </div>}
        <span style={{ marginLeft: isEmployee ? 'auto' : undefined, display: 'flex' }}><ThemeToggle /></span>
        <div className="relative" style={{ marginLeft: undefined }}>
          <button aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`} className="sg-bell"
            onClick={() => { setShowNotifs(!showNotifs); loadNotifs(); }}>
            {ic(<><path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.7 3h15.4Z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></>)}
            {!!unread && <i />}</button>
          {showNotifs && <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-40">
            <p className="font-semibold text-sm mb-2">Notifications</p>
            {notifs.length ? <ul className="space-y-2 max-h-80 overflow-auto">{notifs.map(n =>
              <li key={n.id} className={`text-sm rounded-lg p-2.5 cursor-pointer hover:ring-2 hover:ring-violet-300 ${n.is_read ? 'bg-slate-50' : 'bg-brand-50'}`} title="Open related page" onClick={() => { setShowNotifs(false); const t = `${n.title} ${n.body}`.toLowerCase(); go(/agent|workflow|approval/.test(t) ? 'Agent Activity' : /assessment/.test(t) ? 'Assessments' : /plan|learning|training/.test(t) ? 'Training Plans' : /skill|review|evidence/.test(t) ? 'People' : 'Team Overview', /review|evidence|pending/.test(t) ? { people: 'pending' } : /approval|pending/.test(t) ? { status: 'pending' } : {}); }}>
                <p className="font-medium">{n.title}</p><p className="text-slate-600">{n.body}</p>
                <p className="text-xs text-slate-500 mt-1">{fmtDate(n.created_at)}
                  {!n.is_read && <button className="text-brand-700 underline ml-2" onClick={async (e: Any) => {
                    e.stopPropagation(); await post(`/notifications/${n.id}/read`).catch(() => {}); loadNotifs(); }}>Mark read</button>}</p></li>)}</ul>
            : <p className="text-sm text-slate-500">Nothing new. 🎉</p>}
          </div>}
        </div>
        <button className="sg-topava" aria-label={`${roleLabel} — sign out`} title="Sign out" onClick={signOut}>
          <span className="sg-ava">{initials(roleLabel)}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </header>

      <main className="sg-content">
        {current === 'Team Overview' && <Overview go={go} params={navParams} />}
        {current === 'People' && <People user={user} openId={openEmp} clearOpen={() => setOpenEmp(null)} go={go} params={navParams} />}
        {current === 'My Profile' && <div className="space-y-4">
          <div><h1 className="text-2xl font-bold text-ink">My Profile</h1>
            <p className="text-slate-600 text-sm mt-1">Your confirmed skills, gaps and training plan.</p></div>
          <EmployeeDetail id={myEmpId} user={user} go={go} /></div>}
        {current === 'Skill Gaps' && <SkillGaps go={go} params={navParams} />}
        {current === 'Training Plans' && <Training user={user} go={go} params={navParams} />}
        {current === 'Assessments' && <Assessments user={user} go={go} params={navParams} />}
        {current === 'Skills Library' && <SkillsLibrary go={go} params={navParams} />}
        {current === 'Role Requirements' && <Roles go={go} params={navParams} />}
        {current === 'Reports' && <Reports go={go} params={navParams} />}
        {current === 'Integrations' && <Integrations go={go} params={navParams} />}
        {current === 'Agent Activity' && <AgentActivity go={go} params={navParams} />}
        {current === 'How It Works' && <HowItWorks go={go} params={navParams} />}
        {current === 'Settings' && <Settings user={user} org={org} refreshOrg={loadMe} go={go} params={navParams} />}
      </main>
      <footer className="sg-foot">SkillGap AI — confirmed skills only count toward readiness; unknown never means lacking.</footer>
    </div>
    <Toasts />
  </div>;
}
