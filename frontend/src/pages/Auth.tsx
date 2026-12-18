import { useState } from 'react';
import { post, toast, errToast, type Any } from '../api';
import { Btn, Input, Field, Card } from '../ui';

const DEMO = [
  ['admin@demo.skillgap.ai', 'Admin — everything'],
  ['hr@demo.skillgap.ai', 'HR — full people access'],
  ['manager@demo.skillgap.ai', 'Manager — team view'],
  ['employee@demo.skillgap.ai', 'Employee — own profile only'],
];

export default function Auth({ onAuth }: { onAuth: (r: Any) => void }) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [f, setF] = useState<Any>({ email: '', password: '', name: '', org_name: '', token: '', new_password: '' });
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const set = (k: string) => (e: Any) => setF({ ...f, [k]: e.target.value });
  const submit = async (e: Any) => {
    e.preventDefault(); setBusy(true); setNote('');
    try {
      if (mode === 'login') onAuth(await post('/auth/login', { email: f.email, password: f.password }));
      else if (mode === 'register') onAuth(await post('/auth/register', { email: f.email, password: f.password, name: f.name, org_name: f.org_name }));
      else if (mode === 'forgot') {
        const r = await post('/auth/forgot-password', { email: f.email });
        setNote(r.message || 'If that email exists, reset instructions are on their way.');
        if (r.dev_token) { setF({ ...f, token: r.dev_token }); setMode('reset'); toast('Demo reset code filled in for you'); }
      } else {
        await post('/auth/reset-password', { token: f.token, new_password: f.new_password });
        toast('Password changed — please sign in'); setMode('login');
      }
    } catch (err) { errToast(err); } finally { setBusy(false); }
  };
  const titles: Any = { login: 'Welcome back', register: 'Create your organisation', forgot: 'Forgot your password?', reset: 'Choose a new password' };
  return <div className="min-h-screen bg-gradient-to-br from-brand-50 to-slate-100 flex items-center justify-center p-4">
    <div className="w-full max-w-md space-y-4">
      <div className="text-center"><p className="text-4xl" aria-hidden>🎯</p>
        <h1 className="text-3xl font-bold text-ink mt-1">SkillGap AI</h1>
        <p className="text-slate-600 text-sm mt-1">Know who is ready, where the gaps are, and how to close them.</p></div>
      <Card title={titles[mode]}>
        <form className="space-y-3" onSubmit={submit}>
          {mode === 'register' && <>
            <Field label="Your name *"><Input required value={f.name} onChange={set('name')} autoComplete="name" /></Field>
            <Field label="Organisation name *"><Input required value={f.org_name} onChange={set('org_name')} placeholder="e.g. Acme Ltd" /></Field></>}
          {mode !== 'reset' && <Field label="Work email *"><Input required type="email" value={f.email} onChange={set('email')} autoComplete="email" /></Field>}
          {(mode === 'login' || mode === 'register') &&
            <Field label="Password *"><Input required type="password" value={f.password} onChange={set('password')}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></Field>}
          {mode === 'reset' && <>
            <Field label="Reset code *"><Input required value={f.token} onChange={set('token')} /></Field>
            <Field label="New password *"><Input required type="password" value={f.new_password} onChange={set('new_password')} autoComplete="new-password" /></Field></>}
          {note && <p className="text-sm bg-brand-50 text-brand-700 rounded-lg p-3">{note}</p>}
          <Btn type="submit" disabled={busy} className="w-full !py-2.5">
            {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : mode === 'forgot' ? 'Send reset instructions' : 'Set new password'}</Btn>
        </form>
        <div className="flex flex-wrap justify-between gap-2 mt-4 text-sm">
          {mode !== 'login' && <button className="text-brand-700 underline" onClick={() => setMode('login')}>← Sign in</button>}
          {mode === 'login' && <><button className="text-brand-700 underline" onClick={() => setMode('register')}>New here? Create an organisation</button>
            <button className="text-brand-700 underline" onClick={() => setMode('forgot')}>Forgot password?</button></>}
        </div>
      </Card>
      <Card title="👋 Just exploring? Use a demo account">
        <p className="text-sm text-slate-600 mb-2">Password for all demo accounts: <code className="bg-slate-100 rounded px-1.5 py-0.5 font-semibold">Demo@123</code></p>
        <ul className="space-y-1.5">{DEMO.map(([email, label]) =>
          <li key={email}><button className="w-full text-left text-sm border border-slate-200 rounded-lg px-3 py-2 hover:bg-brand-50"
            onClick={() => { setF({ ...f, email, password: 'Demo@123' }); setMode('login'); }}>
            <b>{email}</b><span className="block text-xs text-slate-500">{label} — tap to fill in, then Sign in</span></button></li>)}</ul>
      </Card>
    </div></div>;
}
