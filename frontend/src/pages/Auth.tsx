import { useState } from 'react';
import { post, toast, errToast, type Any } from '../api';
import { clickProps, stop, scrollFlash } from '../ui';
import './login.css';
import ThemeToggle from '../ThemeToggle';

const DEMO = [
  ['hr@demo.skillgap.ai', 'HR Manager — full people access (best for the demo)'],
  ['admin@demo.skillgap.ai', 'Organisation Admin — everything'],
  ['manager@demo.skillgap.ai', 'Department Manager — team view'],
  ['employee@demo.skillgap.ai', 'Employee — own profile only'],
  ['super@demo.skillgap.ai', 'Super Admin — platform view'],
];

const P = '#6d28d9';
const I = {
  logo: <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden><defs><linearGradient id="sgLogo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8"/><stop offset=".55" stopColor="#6366f1"/><stop offset="1" stopColor="#a855f7"/></linearGradient></defs><path fill="url(#sgLogo)" d="M24 3 42 15v7L29 12.6 15 22l9 6.2L37 19v7L24 35 6 23v-7L19 5.6Z" opacity=".95"/><path fill="url(#sgLogo)" d="M24 45 6 33v-7l13 9.4L33 26l-9-6.2L11 29v-7l13-9 18 12v7L29 42.4Z" opacity=".8"/></svg>,
  target: <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke={P} strokeWidth="1.9" aria-hidden><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill={P}/><path d="M12 3v3M21 12h-3"/></svg>,
  chart: <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke={P} strokeWidth="2.1" strokeLinecap="round" aria-hidden><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" transform="translate(-1 0)"/></svg>,
  cap: <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={P} strokeWidth="1.9" strokeLinejoin="round" aria-hidden><path d="M12 4 22 9l-10 5L2 9Z"/><path d="M6 11.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.5M22 9v5"/></svg>,
  trend: <svg width="27" height="27" viewBox="0 0 24 24" fill="none" stroke={P} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/></svg>,
  mail: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>,
  lock: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="5" y="10" width="14" height="10" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/></svg>,
  eye: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z"/><circle cx="12" cy="12" r="3"/></svg>,
  eyeOff: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><path d="M4 4l16 16M9.9 5.2A9.6 9.6 0 0 1 12 5c6 0 9.5 7 9.5 7a17.6 17.6 0 0 1-3.2 3.9M6 7.5A16.9 16.9 0 0 0 2.5 12S6 19 12 19c1.2 0 2.3-.3 3.3-.7"/></svg>,
  user: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-3.6 4.5-5 8-5s6.5 1.4 8 5"/></svg>,
  building: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><rect x="5" y="3" width="14" height="18" rx="1.5"/><path d="M9 8h2M13 8h2M9 12h2M13 12h2M10 21v-3h4v3"/></svg>,
  key: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="8" cy="14" r="4.5"/><path d="m11.5 10.5 8-8M17 5l3 3M14.5 7.5l2.5 2.5"/></svg>,
  spark: <svg width="26" height="26" viewBox="0 0 24 24" fill={P} aria-hidden><path d="M12 2l1.9 6.1L20 10l-6.1 1.9L12 18l-1.9-6.1L4 10l6.1-1.9Z"/><path d="M19 15l.9 2.6L22.5 18.5l-2.6.9L19 22l-.9-2.6-2.6-.9 2.6-.9Z"/></svg>,
  home: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><path d="m4 11 8-7 8 7v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 20Z"/></svg>,
  people: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1.2-3.2 3.6-4.5 6.5-4.5s5.3 1.3 6.5 4.5M16 5.2a3.5 3.5 0 0 1 0 6.1M18.5 15.8c1.4.7 2.4 2 3 4.2"/></svg>,
  google: <svg width="21" height="21" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9Z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7Z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44Z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C41 35.4 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9Z"/></svg>,
  ms: <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden><rect x="2" y="2" width="9.5" height="9.5" fill="#f25022"/><rect x="12.5" y="2" width="9.5" height="9.5" fill="#7fba00"/><rect x="2" y="12.5" width="9.5" height="9.5" fill="#00a4ef"/><rect x="12.5" y="12.5" width="9.5" height="9.5" fill="#ffb900"/></svg>,
};

const FEATURES: [Any, string, string][] = [
  [I.target, 'Assess & Map Skills', 'Get a clear view of workforce capabilities'],
  [I.chart, 'Identify Skill Gaps', 'Find role-wise and team-wise gaps'],
  [I.cap, 'Personalized Learning', 'AI-recommended learning paths'],
  [I.trend, 'Track Progress', 'Measure skill development and impact'],
];

function MockDashboard({ focusSignIn, openDemo }: Any) {
  const inner = (fn: () => void, label: string) => ({
    role: 'link' as const, tabIndex: 0, 'aria-label': label, title: label,
    onClick: (e: Any) => { stop(e); fn(); },
    onKeyDown: (e: Any) => { stop(e); if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } },
  });
  return <div className="sg-mockwrap sg-clickable"
    {...clickProps(focusSignIn, 'Sign in to see your SkillGap AI dashboard')}>
    <div className="sg-badge sg-badge-a sg-clickable"
      {...inner(focusSignIn, 'Sign in for AI-powered skill analysis')}>
      {I.spark}<span><b>AI-Powered</b><small>Skill Analysis</small></span></div>
    <div className="sg-mock" aria-hidden>
      <div className="sg-mock-brand"><span style={{ display: 'flex', width: 26, height: 26, overflow: 'hidden' }}><span style={{ transform: 'scale(.565)', transformOrigin: 'top left', display: 'flex' }}>{I.logo}</span></span>SkillGap AI</div>
      <div className="sg-mock-nav"><span className="on">{I.home}</span><span>{I.people}</span><span>{I.chart}</span><span>{I.cap}</span></div>
      <div className="sg-mock-card">
        <p className="sg-mock-title">Workforce Skill Insights</p>
        <div className="sg-mock-grid">
          <div className="sg-donut">
            <svg width="148" height="148" viewBox="0 0 148 148">
              <defs><linearGradient id="sgDonutGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#38bdf8"/><stop offset=".55" stopColor="#6366f1"/><stop offset="1" stopColor="#a855f7"/></linearGradient></defs>
              <circle className="track" cx="74" cy="74" r="64" fill="none" strokeWidth="15"/>
              <circle className="val" cx="74" cy="74" r="64" fill="none" strokeWidth="15"/>
            </svg>
            <div className="sg-donut-c"><b>76%</b><small>Skill Alignment</small></div>
          </div>
          <div className="sg-bars"><i/><i/><i/><i/><i/></div>
        </div>
        <div className="sg-gaps"><h4>Top Skill Gaps</h4>
          {[['Cloud Computing', 42], ['Data Engineering', 36], ['Generative AI', 28]].map(([n, v]) =>
            <div className="sg-gap" key={n as string}><span>{n}</span><span className="bar"><i style={{ width: `${v}%` }}/></span><span>{v}%</span></div>)}
        </div>
      </div>
    </div>
    <div className="sg-badge sg-badge-b sg-clickable"
      {...inner(openDemo, 'Try a demo account to see generated learning plans')}>
      {I.cap}<span><b>Learning Plans</b><small>Generated</small></span><span className="count">28</span></div>
  </div>;
}

const store = {
  get(k: string) { try { return localStorage.getItem(k) || ''; } catch { return ''; } },
  set(k: string, v: string) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* ignore */ } },
};

export default function Auth({ onAuth }: { onAuth: (r: Any) => void }) {
  const [mode, setModeState] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [f, setF] = useState<Any>({ email: store.get('sg-remember-email'), password: '', name: '', org_name: '', token: '', new_password: '' });
  const [busy, setBusy] = useState(false); const [note, setNote] = useState(''); const [err, setErr] = useState('');
  const [showPw, setShowPw] = useState(false); const [remember, setRemember] = useState(true);
  const [demoOpen, setDemoOpen] = useState(false);
  const set = (k: string) => (e: Any) => setF((x: Any) => ({ ...x, [k]: e.target.value }));
  /* Switching forms clears the previous form's message and re-hides passwords. */
  const setMode = (m: typeof mode) => { setModeState(m); setNote(''); setErr(''); setShowPw(false); };
  const submit = async (e: Any) => {
    e.preventDefault();
    if (busy) return; // Enter-mashing / double-click must not double-submit
    setBusy(true); setNote(''); setErr('');
    const email = String(f.email || '').trim();
    try {
      if (mode === 'login') {
        /* Remember me controls the session itself (persistent vs this-tab-only
           token in api.ts), not just the prefilled email. */
        store.set('sg-session-only', remember ? '' : '1');
        store.set('sg-remember-email', remember ? email : '');
        onAuth(await post('/auth/login', { email, password: f.password }));
      } else if (mode === 'register') {
        store.set('sg-session-only', '');
        onAuth(await post('/auth/register', { email, password: f.password, name: String(f.name).trim(), org_name: String(f.org_name).trim() }));
      } else if (mode === 'forgot') {
        const r = await post('/auth/forgot-password', { email });
        if (r.dev_token) {
          setF((x: Any) => ({ ...x, token: r.dev_token })); setMode('reset');
          toast('Demo reset code filled in for you');
        } else setNote(r.message || 'If that email exists, reset instructions are on their way.');
      } else {
        await post('/auth/reset-password', { token: String(f.token).trim(), new_password: f.new_password });
        setF((x: Any) => ({ ...x, token: '', new_password: '', password: '' }));
        toast('Password changed — please sign in'); setMode('login');
      }
    } catch (e2: Any) {
      setErr(e2?.message || 'Something went wrong — please try again'); errToast(e2);
    } finally { setBusy(false); }
  };
  const heads: Any = {
    login: ['Welcome Back', 'Sign in to your SkillGap AI workspace'],
    register: ['Create Organisation', 'Set up your SkillGap AI workspace'],
    forgot: ['Forgot Password?', 'We will send you reset instructions'],
    reset: ['New Password', 'Choose a new password for your account'],
  };
  const social = (name: string) => toast(`${name} sign-in is not configured yet — please use your work email.`, 'err');
  const focusSignIn = () => {
    if (mode !== 'login') setMode('login');
    scrollFlash('sg-signin-card', 60);
    setTimeout(() => document.getElementById('sg-email-input')?.focus({ preventScroll: true }), 420);
  };
  const openDemo = () => { setMode('login'); setDemoOpen(true); scrollFlash('sg-demo', 60); };
  const field = (label: string, icon: Any, input: Any, id?: string) => <div>
    <label className="sg-label" htmlFor={id}>{label}</label>
    <div className="sg-inputwrap"><span className="ic">{icon}</span>{input}</div></div>;
  const pwField = (label: string, k: string, auto: string) => field(label, I.lock, <>
    <input className="sg-input" id={`sg-${k}-input`} required minLength={auto === 'new-password' ? 6 : undefined} type={showPw ? 'text' : 'password'} value={f[k]} onChange={set(k)} autoComplete={auto} placeholder="••••••••••"/>
    <button type="button" className="sg-eye" aria-label={showPw ? 'Hide password' : 'Show password'} aria-pressed={showPw} onClick={() => setShowPw(!showPw)}>{showPw ? I.eyeOff : I.eye}</button></>, `sg-${k}-input`);

  return <div className="sg-login">
    <ThemeToggle className="sg-theme-toggle-login" />
    <div className="sg-curve"/><div className="sg-dots"/><div className="sg-blob sg-blob-a"/><div className="sg-blob sg-blob-b"/>
    <svg className="sg-waves" viewBox="0 0 800 190" preserveAspectRatio="none" aria-hidden>
      {[0, 22, 44, 66, 88].map(o => <path key={o} d={`M-20 ${150 - o} C 180 ${70 - o}, 340 ${190 - o}, 540 ${110 - o} S 760 ${60 - o}, 830 ${100 - o}`} fill="none" stroke="#b7a6f5" strokeWidth="1.4" opacity={0.75 - o / 160}/>)}
    </svg>
    <div className="sg-shell">
      <section className="sg-hero">
        <div className="sg-logo sg-clickable" {...clickProps(focusSignIn, 'Sign in to SkillGap AI')}>{I.logo}<div><div className="sg-logo-name">SkillGap AI</div><div className="sg-logo-sub">Workforce Skill Intelligence</div></div></div>
        <h1 className="sg-h1">Turn Workforce Skills<br/>into <span className="grad">Business Growth
          <svg className="sg-swoosh" viewBox="0 0 320 12" preserveAspectRatio="none" aria-hidden><path d="M4 9 C 90 2, 230 2, 316 7"/></svg></span></h1>
        <p className="sg-sub">AI-powered skill analysis to identify gaps, upskill employees, and build a future-ready team.</p>
        <div className="sg-features">{FEATURES.map(([icon, t, s], i) =>
          <div className="sg-feature sg-clickable" key={t}
            {...clickProps(i < 2 ? focusSignIn : openDemo,
              i < 2 ? `Sign in — ${t}` : `Try a demo account — ${t}`)}>
            <div className="sg-ficon">{icon}</div>
            <div><div className="sg-ftitle">{t}</div><div className="sg-fsub">{s}</div></div></div>)}</div>
      </section>

      <MockDashboard focusSignIn={focusSignIn} openDemo={openDemo}/>

      <section className="sg-cardwrap">
        <div className="sg-card" id="sg-signin-card">
          <h2>{heads[mode][0]}</h2><p className="lede">{heads[mode][1]}</p>
          <form className="sg-form" onSubmit={submit}>
            {mode === 'register' && <>
              {field('Your Name', I.user, <input className="sg-input" id="sg-name-input" required value={f.name} onChange={set('name')} autoComplete="name" placeholder="e.g. Priya Sharma"/>, 'sg-name-input')}
              {field('Organisation Name', I.building, <input className="sg-input" id="sg-org-input" required value={f.org_name} onChange={set('org_name')} autoComplete="organization" placeholder="e.g. Acme Ltd"/>, 'sg-org-input')}
            </>}
            {mode !== 'reset' && field('Work Email', I.mail,
              <input className="sg-input" id="sg-email-input" required type="email" value={f.email} onChange={set('email')} autoComplete="email" placeholder="you@company.com"/>, 'sg-email-input')}
            {(mode === 'login' || mode === 'register') && pwField('Password', 'password', mode === 'login' ? 'current-password' : 'new-password')}
            {mode === 'reset' && <>
              {field('Reset Code', I.key, <input className="sg-input" id="sg-token-input" required value={f.token} onChange={set('token')} autoComplete="one-time-code" placeholder="Paste your reset code"/>, 'sg-token-input')}
              {pwField('New Password', 'new_password', 'new-password')}
            </>}
            {mode === 'login' && <div className="sg-row">
              <label className="sg-remember"><input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}/>Remember me</label>
              <button type="button" className="sg-link" disabled={busy} onClick={() => setMode('forgot')}>Forgot password?</button>
            </div>}
            {note && <p className="sg-note" role="status">{note}</p>}
            {err && <p className="sg-note sg-note-err" role="alert">{err}</p>}
            <button type="submit" id="sg-submit" className="sg-signin" disabled={busy}>
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Organisation' : mode === 'forgot' ? 'Send Reset Instructions' : 'Set New Password'}
              {!busy && <span className="arr" aria-hidden>→</span>}
            </button>
            {mode === 'login' && <>
              <div className="sg-divider">Or continue with</div>
              <div className="sg-social">
                <button type="button" disabled={busy} onClick={() => social('Google')} title="Google sign-in is not configured yet">{I.google}Continue with Google</button>
                <button type="button" disabled={busy} onClick={() => social('Microsoft')} title="Microsoft sign-in is not configured yet">{I.ms}Continue with Microsoft</button>
              </div>
              <p className="sg-newhere">New here?{' '}
                <button type="button" className="sg-link" disabled={busy} onClick={() => setMode('register')}>Create an Organisation</button></p>
            </>}
            {mode !== 'login' && <p className="sg-newhere">
              <button type="button" className="sg-link" disabled={busy} onClick={() => setMode('login')}>← Back to Sign In</button></p>}
          </form>
        </div>
        <div className="sg-demo" id="sg-demo">
          <button type="button" className="sg-demo-toggle" aria-expanded={demoOpen} onClick={() => setDemoOpen(!demoOpen)}>
            👋 Just exploring? Use a demo account {demoOpen ? '▴' : '▾'}</button>
          {demoOpen && <div className="sg-demo-panel">
            <p>Password for all demo accounts: <code>Demo@123</code> — tap one to fill it in, then Sign In.</p>
            <ul>{DEMO.map(([email, label]) => <li key={email}>
              <button type="button" disabled={busy} onClick={() => {
                setF((x: Any) => ({ ...x, email, password: 'Demo@123' })); setMode('login');
                /* The picker sits below the card (off-screen on mobile): take the
                   user to the filled form so the tap visibly did something. */
                scrollFlash('sg-signin-card', 60);
                setTimeout(() => document.getElementById('sg-submit')?.focus({ preventScroll: true }), 420);
              }}>
                <b>{email}</b><small>{label}</small></button></li>)}</ul>
          </div>}
        </div>
      </section>
    </div>
  </div>;
}
