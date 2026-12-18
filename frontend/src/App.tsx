import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post, getToken, setToken, toast, errToast, type Any } from './api';
import { Loading, Empty, fmtDate, asList, clickProps, type NavParams } from './ui';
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
const initials = (n: string) => (n || '?').split(/\s+/).filter(Boolean).map(w => w[0]).slice(0, 2).join('').toUpperCase() || '?';
const LOGO = <svg width="40" height="40" viewBox="0 0 48 48" aria-hidden><defs>
  <linearGradient id="sgShellLogo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8" />
  <stop offset=".55" stopColor="#6366f1" /><stop offset="1" stopColor="#a855f7" /></linearGradient></defs>
  <path fill="url(#sgShellLogo)" d="M24 3 42 15v7L29 12.6 15 22l9 6.2L37 19v7L24 35 6 23v-7L19 5.6Z" opacity=".95" />
  <path fill="url(#sgShellLogo)" d="M24 45 6 33v-7l13 9.4L33 26l-9-6.2L11 29v-7l13-9 18 12v7L29 42.4Z" opacity=".8" /></svg>;

function Toasts() {
  const [items, setItems] = useState<Any[]>([]);
  const timers = useRef<Record<string, Any>>({});
  useEffect(() => {
    const h = (e: Any) => {
      const { msg, kind } = e.detail || {};
      if (!msg) return;
      setItems(x => {
        if (x.some(i => i.msg === msg && i.kind === kind)) return x; // no duplicate stack
        const id = Date.now() + Math.random();
        timers.current[id] = setTimeout(
          () => setItems(y => y.filter(i => i.id !== id)), kind === 'err' ? 7000 : 4500);
        return [...x, { id, msg, kind }].slice(-4); // cap the queue
      });
    };
    window.addEventListener('sg-toast', h);
    const t = timers.current;
    return () => { window.removeEventListener('sg-toast', h); Object.values(t).forEach(clearTimeout); };
  }, []);
  const dismiss = (id: Any) => { clearTimeout(timers.current[id]); setItems(x => x.filter(i => i.id !== id)); };
  return <div className="fixed bottom-4 right-4 z-[70] space-y-2 max-w-sm w-[calc(100vw-2rem)] sm:w-auto" aria-live="polite">
    {items.map(t => <div key={t.id} role={t.kind === 'err' ? 'alert' : 'status'}
      className={`sg-toast rounded-xl pl-4 pr-2 py-3 text-sm shadow-lg text-white flex items-start gap-2 ${t.kind === 'err' ? 'bg-red-600' : 'bg-slate-900'}`}>
      <span className="flex-1">{t.kind === 'err' ? '⚠️ ' : '✓ '}{t.msg}</span>
      <button type="button" aria-label="Dismiss" onClick={() => dismiss(t.id)}
        className="shrink-0 px-1.5 leading-none text-base opacity-80 hover:opacity-100">×</button>
    </div>)}</div>;
}

export default function App() {
  const [user, setUser] = useState<Any>(null);
  const [org, setOrg] = useState<Any>(null);
  const [checking, setChecking] = useState(!!getToken());
  const [sessionError, setSessionError] = useState('');
  const [slowCheck, setSlowCheck] = useState(false);
  const [page, setPage] = useState('Team Overview');
  const [navNonce, setNavNonce] = useState(0);
  const [openEmp, setOpenEmp] = useState<number | null>(null);
  const [navParams, setNavParams] = useState<NavParams>({});
  const [menu, setMenu] = useState(false);
  const [notifs, setNotifs] = useState<Any[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Any[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState('');
  const [searchErr, setSearchErr] = useState(false);
  const searchTimer = useRef<Any>(null);
  const searchSeq = useRef(0);
  const notifSeq = useRef(0);
  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<Any>(null); userRef.current = user;

  /* Every trace of the previous session goes: page, deep-link params, open
     employee, notifications, search — so the next user never inherits them. */
  const resetSession = useCallback(() => {
    searchSeq.current++; notifSeq.current++; clearTimeout(searchTimer.current);
    setUser(null); setOrg(null); setPage('Team Overview'); setNavParams({});
    setOpenEmp(null); setNotifs([]); setShowNotifs(false); setMenu(false);
    setQuery(''); setResults([]); setSearchOpen(false); setSearching(false);
    setSearched(''); setSearchErr(false); setSessionError(''); setChecking(false);
  }, []);

  const loadMe = useCallback(async () => {
    const tokenUsed = getToken();
    if (!tokenUsed) { setChecking(false); return; }
    try {
      const r = await get('/auth/me');
      if (getToken() !== tokenUsed) return; // signed out / switched account meanwhile
      if (!r?.user) throw new Error('Unexpected response from the server');
      setUser(r.user); setOrg(r.organization); setSessionError('');
      setPage(p => r.user.role === 'employee' && !EMPLOYEE_NAV.includes(p) ? 'My Profile' : p);
    } catch (e: Any) {
      if (getToken() !== tokenUsed) return; // a newer session owns the screen now
      if (e?.status === 401) { setToken(''); resetSession(); }
      else if (userRef.current) errToast(e); // refreshOrg failure: stay signed in
      else setSessionError(e?.message || 'Could not reach the server'); // keep the token: may be a cold start
    } finally { setChecking(false); }
  }, [resetSession]);
  useEffect(() => { if (getToken()) loadMe(); }, [loadMe]);
  useEffect(() => {
    const h = () => resetSession();
    window.addEventListener('sg-unauthorized', h); return () => window.removeEventListener('sg-unauthorized', h);
  }, [resetSession]);
  useEffect(() => {
    if (!checking) { setSlowCheck(false); return; }
    const t = setTimeout(() => setSlowCheck(true), 8000);
    return () => clearTimeout(t);
  }, [checking]);

  const loadNotifs = useCallback(() => {
    const tokenUsed = getToken(); const mine = ++notifSeq.current;
    get('/notifications')
      .then(r => { if (notifSeq.current === mine && getToken() === tokenUsed) setNotifs(asList(r)); })
      .catch(() => { /* bell stays as-is; opening the panel retries */ });
  }, []);
  useEffect(() => { if (user) loadNotifs(); }, [user?.id, page, loadNotifs]); // eslint-disable-line
  useEffect(() => { // notification panel: outside click / Escape closes
    if (!showNotifs) return;
    const close = (e: Any) => { if (!notifRef.current?.contains(e.target)) setShowNotifs(false); };
    const esc = (e: Any) => { if (e.key === 'Escape') setShowNotifs(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [showNotifs]);
  useEffect(() => { // mobile drawer: Escape closes, background does not scroll
    if (!menu) return;
    const esc = (e: Any) => { if (e.key === 'Escape') setMenu(false); };
    document.addEventListener('keydown', esc);
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = prev; };
  }, [menu]);

  if (checking) return <div className="min-h-screen flex flex-col items-center justify-center gap-2 px-4 text-center">
    <Loading text="Signing you in…" />
    {slowCheck && <>
      <p className="text-sm text-slate-500 -mt-6">The server may be waking up — this can take a moment.</p>
      <button type="button" className="text-sm text-brand-700 underline"
        onClick={() => { setToken(''); resetSession(); }}>Use a different account</button>
    </>}
    <Toasts /></div>;
  if (!user && sessionError) return <div className="min-h-screen flex items-center justify-center px-4">
    <div className="bg-white rounded-2xl shadow-card border border-slate-200 p-6 max-w-sm w-full text-center space-y-3">
      <h1 className="font-semibold text-ink">Could not sign you back in</h1>
      <p className="text-sm text-slate-600">{sessionError}. Your session is still saved on this device.</p>
      <div className="flex gap-2 justify-center pt-1">
        <button type="button" className="rounded-lg px-4 py-2 text-sm font-medium bg-brand-600 text-white hover:bg-brand-700"
          onClick={() => { setChecking(true); loadMe(); }}>Try again</button>
        <button type="button" className="rounded-lg px-4 py-2 text-sm font-medium border border-slate-300 text-slate-800"
          onClick={() => { setToken(''); resetSession(); }}>Sign in again</button>
      </div>
    </div><Toasts /></div>;
  if (!user) return <><Auth onAuth={r => {
    if (!r?.token || !r?.user) { toast('Sign-in failed — unexpected response from the server', 'err'); return; }
    resetSession();
    setToken(r.token); setUser(r.user); setOrg(r.organization);
    setPage(r.user.role === 'employee' ? 'My Profile' : 'Team Overview');
  }} /><Toasts /></>;

  const isEmployee = user.role === 'employee';
  const nav = isEmployee ? EMPLOYEE_NAV : NAV;
  const current = isEmployee && !EMPLOYEE_NAV.includes(page) ? 'My Profile' : page;
  const go = (p: string, params?: NavParams | number) => {
    let pr: NavParams = typeof params === 'number' ? { empId: params } : (params || {});
    /* Role guard at the router, not just the nav: an employee card/link to a
       manager page (or anyone to My Profile / an unknown page) lands somewhere
       valid instead of a forbidden or blank screen. */
    if (isEmployee && !EMPLOYEE_NAV.includes(p)) { p = 'My Profile'; pr = {}; }
    else if (!isEmployee && p === 'My Profile') { p = 'Team Overview'; pr = {}; }
    else if (!NAV.includes(p) && p !== 'My Profile') { p = isEmployee ? 'My Profile' : 'Team Overview'; pr = {}; }
    /* Same-page navigation (nav re-click, org pill, notification, search)
       remounts the page so deep-link params/filters apply fresh instead of
       the click appearing to do nothing. */
    if (p === current) setNavNonce(n => n + 1);
    setPage(p); setNavParams(pr);
    /* openEmp is People-only: an empId param meant for Skill Gaps / Training /
       Assessments must not leak into a later plain visit to People. */
    setOpenEmp(p === 'People' && pr.empId ? pr.empId : null);
    setMenu(false); setShowNotifs(false);
    searchSeq.current++; clearTimeout(searchTimer.current);
    setResults([]); setQuery(''); setSearchOpen(false); setSearching(false); setSearched('');
    window.scrollTo({ top: 0 });
  };
  const unread = notifs.filter(n => !n.is_read).length;
  const roleLabel = ROLE_LABEL[user.role] || user.role;
  const displayName = user.name || roleLabel;
  const signOut = () => { setToken(''); resetSession(); };
  const onSearch = (q: string) => {
    setQuery(q); clearTimeout(searchTimer.current);
    const mine = ++searchSeq.current;
    if (q.trim().length < 2) { setResults([]); setSearchOpen(false); setSearching(false); setSearched(''); setSearchErr(false); return; }
    setSearchOpen(true); setSearching(true); setSearchErr(false);
    searchTimer.current = setTimeout(() => {
      get(`/employees?q=${encodeURIComponent(q.trim())}`)
        .then(r => { if (searchSeq.current === mine) { setResults(asList(r).slice(0, 6)); setSearched(q.trim()); } })
        .catch(() => { if (searchSeq.current === mine) { setResults([]); setSearched(q.trim()); setSearchErr(true); } })
        .finally(() => { if (searchSeq.current === mine) setSearching(false); });
    }, 250);
  };
  const markRead = (n: Any) => {
    if (n.is_read) return;
    setNotifs(x => x.map(i => i.id === n.id ? { ...i, is_read: true } : i));
    post(`/notifications/${n.id}/read`).catch(e => {
      setNotifs(x => x.map(i => i.id === n.id ? { ...i, is_read: false } : i));
      errToast(e);
    });
  };
  const openNotif = (n: Any) => {
    markRead(n); setShowNotifs(false);
    const t = `${n.title || ''} ${n.body || ''}`.toLowerCase();
    go(/agent|workflow|approval/.test(t) ? 'Agent Activity'
      : /assessment/.test(t) ? 'Assessments'
      : /plan|learning|training/.test(t) ? 'Training Plans'
      : /skill|review|evidence/.test(t) ? 'People' : 'Team Overview',
      /review|evidence|pending/.test(t) && !/agent|workflow|approval|assessment/.test(t) ? { people: 'pending' }
      : /approval|pending/.test(t) ? { status: 'pending' } : {});
  };
  const homePage = isEmployee ? 'My Profile' : 'Team Overview';
  const orgDest = () => go(isEmployee ? 'My Profile' : 'Settings', isEmployee ? {} : { section: 'organisation' });

  return <div className="sg-appshell">
    {menu && <div className="sg-scrim" onClick={() => setMenu(false)} />}
    <aside id="sg-sidebar" className={`sg-side ${menu ? 'open' : ''}`}>
      <div className="sg-brand sg-clickable" {...clickProps(() => go(homePage), `Go to ${homePage}`)}>{LOGO}<div><b>SkillGap AI</b><small>Workforce Skill Intelligence</small></div></div>
      <button type="button" className="sg-orgpill" onClick={orgDest} title={isEmployee ? 'My Profile' : 'Organisation settings'}>
        {ic(<><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-3h4v3" /></>)}
        <span>{org?.name || 'Your organisation'}</span>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
      </button>
      <nav className="sg-nav" aria-label="Main">
        {nav.map((label, i) => <button type="button" key={label} onClick={() => go(label)} aria-current={current === label ? 'page' : undefined}
          className={current === label ? 'on' : ''} style={{ animationDelay: `${i * 45}ms` }}>{ICONS[label]}{label}</button>)}
      </nav>
      <svg className="sg-wave" viewBox="0 0 248 150" preserveAspectRatio="none" aria-hidden>
        <path d="M0 95 C 60 55, 110 130, 170 90 S 240 60, 248 75 L248 150 L0 150Z" fill="rgba(168,85,247,.28)" />
        <path d="M0 115 C 70 80, 130 145, 190 110 S 245 90, 248 100 L248 150 L0 150Z" fill="rgba(124,58,237,.4)" />
        <path d="M0 95 C 60 55, 110 130, 170 90 S 240 60, 248 75" fill="none" stroke="#e879f9" strokeWidth="2" opacity=".8" /></svg>
      <div className="sg-usercard">
        <span className="sg-ava" aria-hidden>{initials(displayName)}</span>
        <div style={{ minWidth: 0 }}><b>{displayName}</b><small title={user.email}>{roleLabel} · {user.email}</small></div>
        <button type="button" className="sg-signout" aria-label="Sign out" title="Sign out" onClick={signOut}>
          {ic(<><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 8l-4 4 4 4M6 12h11" /></>)}</button>
      </div>
    </aside>

    <div className="sg-main">
      <header className="sg-top">
        <button type="button" className="sg-burger" aria-label={menu ? 'Close menu' : 'Open menu'}
          aria-expanded={menu} aria-controls="sg-sidebar" onClick={() => setMenu(!menu)}>☰</button>
        <button type="button" className="sg-org" onClick={orgDest} title={isEmployee ? 'My Profile' : 'Organisation settings'}>
          {ic(<><rect x="5" y="3" width="14" height="18" rx="1.5" /><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-3h4v3" /></>)}
          <span>{org?.name || 'Your organisation'}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
        </button>
        {!isEmployee && <div className="sg-search"
          onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setSearchOpen(false); }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={query} onChange={e => onSearch(e.target.value)} placeholder="Search people..."
            aria-label="Search people" autoComplete="off" role="combobox" aria-expanded={searchOpen}
            aria-controls="sg-search-results"
            onFocus={() => { if (query.trim().length >= 2) setSearchOpen(true); }}
            onKeyDown={e => {
              if (e.key === 'Escape') { setSearchOpen(false); (e.target as HTMLElement).blur(); }
              else if (e.key === 'Enter' && results.length) { e.preventDefault(); go('People', results[0].id); }
            }} />
          {searchOpen && query.trim().length >= 2 && <div className="sg-results" id="sg-search-results" role="listbox" aria-label="People search results">
            {searching && !results.length
              ? <p className="sg-results-note" role="status">Searching…</p>
              : searchErr
              ? <p className="sg-results-note" role="alert">Search failed — please try again.</p>
              : results.length ? results.map((p: Any) =>
                <button type="button" key={p.id} role="option" aria-selected={false} onClick={() => go('People', p.id)}>
                  <span className="sg-ava" style={{ width: 32, height: 32, fontSize: 11 }} aria-hidden>{initials(p.full_name)}</span>
                  <span>{p.full_name}<small>{[p.designation || p.job_role_name, p.department].filter(Boolean).join(' · ')}</small></span>
                </button>)
              : searched === query.trim()
              ? <p className="sg-results-note">No people match “{query.trim()}”.</p>
              : <p className="sg-results-note" role="status">Searching…</p>}
          </div>}
        </div>}
        <span style={{ marginLeft: isEmployee ? 'auto' : undefined, display: 'flex' }}><ThemeToggle /></span>
        <div className="relative" ref={notifRef}>
          <button type="button" aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
            aria-expanded={showNotifs} aria-haspopup="true" className="sg-bell"
            onClick={() => { if (!showNotifs) loadNotifs(); setShowNotifs(!showNotifs); }}>
            {ic(<><path d="M18 16v-5a6 6 0 1 0-12 0v5l-1.7 3h15.4Z" /><path d="M10 21a2.2 2.2 0 0 0 4 0" /></>)}
            {!!unread && <i aria-hidden>{unread > 9 ? '9+' : unread}</i>}</button>
          {showNotifs && <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-40"
            role="region" aria-label="Notifications">
            <p className="font-semibold text-sm mb-2">Notifications{unread ? ` · ${unread} unread` : ''}</p>
            {notifs.length ? <ul className="space-y-2 max-h-80 overflow-auto">{notifs.map(n =>
              <li key={n.id} className={`text-sm rounded-lg p-2.5 hover:ring-2 hover:ring-violet-300 ${n.is_read ? 'bg-slate-50' : 'bg-brand-50'}`}>
                <button type="button" className="block w-full text-left" title="Open related page" onClick={() => openNotif(n)}>
                  <span className="font-medium block">{n.title}</span>
                  <span className="text-slate-600 block">{n.body}</span>
                </button>
                <p className="text-xs text-slate-500 mt-1">{fmtDate(n.created_at)}
                  {!n.is_read && <button type="button" className="text-brand-700 underline ml-2"
                    onClick={() => markRead(n)}>Mark read</button>}</p></li>)}</ul>
            : <p className="text-sm text-slate-500">Nothing new. 🎉</p>}
          </div>}
        </div>
        <button type="button" className="sg-topava"
          aria-label={`${displayName}, ${roleLabel} — ${isEmployee ? 'My Profile' : 'Settings'}`}
          title={isEmployee ? 'My Profile' : 'Settings'} onClick={orgDest}>
          <span className="sg-ava" aria-hidden>{initials(displayName)}</span>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
        </button>
      </header>

      <main className="sg-content" key={navNonce}>
        {current === 'Team Overview' && <Overview go={go} params={navParams} />}
        {current === 'People' && <People user={user} openId={openEmp} clearOpen={() => setOpenEmp(null)} go={go} params={navParams} />}
        {current === 'My Profile' && <div className="space-y-4">
          <div><h1 className="text-2xl font-bold text-ink">My Profile</h1>
            <p className="text-slate-600 text-sm mt-1">Your confirmed skills, gaps and training plan.</p></div>
          {user.employee_id != null
            ? <EmployeeDetail id={user.employee_id} user={user} go={go} />
            : <Empty title="No employee profile is linked to this account yet"
                hint="Ask your HR manager to link your employee record, then sign in again." />}</div>}
        {current === 'Skill Gaps' && <SkillGaps go={go} params={navParams} />}
        {current === 'Training Plans' && <Training user={user} go={go} params={navParams} />}
        {current === 'Assessments' && <Assessments user={user} go={go} params={navParams} />}
        {current === 'Skills Library' && <SkillsLibrary user={user} go={go} params={navParams} />}
        {current === 'Role Requirements' && <Roles user={user} go={go} params={navParams} />}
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
