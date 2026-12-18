export type Any = any;
const BASE = '/api/v1';

/* Storage can throw (blocked cookies / private mode) — never let that blank the app. */
const store = {
  get(s: Storage, k: string) { try { return s.getItem(k) || ''; } catch { return ''; } },
  set(s: Storage, k: string, v: string) { try { v ? s.setItem(k, v) : s.removeItem(k); } catch { /* ignore */ } },
};
/* "Remember me" unchecked => token lives in sessionStorage (this tab session only).
   Auth sets the sg-session-only flag before sign-in; default is persistent. */
export const getToken = () => store.get(localStorage, 'sg_token') || store.get(sessionStorage, 'sg_token');
let unauthorizedFor = '';
export const setToken = (t: string) => {
  store.set(localStorage, 'sg_token', ''); store.set(sessionStorage, 'sg_token', '');
  if (!t) return;
  unauthorizedFor = '';
  const sessionOnly = store.get(localStorage, 'sg-session-only') === '1';
  store.set(sessionOnly ? sessionStorage : localStorage, 'sg_token', t);
};

/** Human message out of every error shape the API (or a proxy) can return:
 *  {detail:"…"} · {detail:[{msg,loc}]} · {detail:{msg|message|error}} ·
 *  {message|error:"…"} · plain-text body · empty body. */
async function parseErr(r: Response): Promise<string> {
  const text = await r.text().catch(() => '');
  let j: Any = null;
  try { j = text ? JSON.parse(text) : null; } catch { /* plain text below */ }
  const pick = (v: Any): string => {
    if (!v) return '';
    if (typeof v === 'string') return v;
    if (Array.isArray(v)) return v.map(pick).filter(Boolean).join('; ');
    if (typeof v === 'object') {
      const loc = Array.isArray(v.loc) ? v.loc.filter((x: Any) => x !== 'body').join('.') : '';
      const msg = pick(v.msg || v.message || v.error || v.detail);
      return msg ? (loc ? `${loc}: ${msg}` : msg) : '';
    }
    return String(v);
  };
  return pick(j?.detail) || pick(j?.message) || pick(j?.error)
    || (text && text.length < 300 && !text.trim().startsWith('<') ? text.trim() : '')
    || (r.status >= 500 ? `Server error (${r.status}) — please try again in a moment`
      : r.statusText || `Request failed (${r.status})`);
}

const AUTH_PATHS = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password'];
function on401(path: string, tokenUsed: string) {
  /* A 401 from sign-in itself is just "wrong password" — it must not tear
     down session state or fire the session-expired path. */
  if (!tokenUsed || AUTH_PATHS.some(p => path.startsWith(p))) return;
  if (unauthorizedFor === tokenUsed) return; // parallel 401s: notify once
  unauthorizedFor = tokenUsed;
  const now = getToken();
  if (now && now !== tokenUsed) return; // a newer session already replaced this one
  if (now === tokenUsed) setToken('');
  window.dispatchEvent(new Event('sg-unauthorized'));
}

async function request(path: string, opts: Any): Promise<Response> {
  const tokenUsed = getToken();
  let r: Response;
  try {
    r = await fetch(BASE + path, {
      ...opts,
      headers: {
        ...(opts.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(tokenUsed ? { Authorization: `Bearer ${tokenUsed}` } : {}),
        ...(opts.headers || {}),
      },
      body: opts.body instanceof FormData || typeof opts.body === 'string' || opts.body == null
        ? opts.body : JSON.stringify(opts.body),
    });
  } catch {
    throw new Error('Cannot reach the server — check your connection and try again');
  }
  if (r.status === 401) on401(path, tokenUsed);
  if (!r.ok) { const e: Any = new Error(await parseErr(r)); e.status = r.status; throw e; }
  return r;
}

export async function api(path: string, opts: Any = {}): Promise<Any> {
  const r = await request(path, opts);
  if (r.status === 204) return null;
  const text = await r.text().catch(() => '');
  if (!text) return null;
  try { return JSON.parse(text); }
  catch { throw new Error('Unexpected response from the server — please try again'); }
}
export const get = (p: string) => api(p);
export const post = (p: string, body?: Any) => api(p, { method: 'POST', body: body ?? {} });
export const patch = (p: string, body: Any) => api(p, { method: 'PATCH', body });
export const put = (p: string, body: Any) => api(p, { method: 'PUT', body });
export const del = (p: string) => api(p, { method: 'DELETE' });

export async function download(path: string, filename: string) {
  const r = await request(path, {}); // same 401 -> back-to-login handling as api()
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  const m = String(msg ?? '').trim();
  if (!m) return;
  window.dispatchEvent(new CustomEvent('sg-toast', { detail: { msg: m, kind } }));
}
export const errToast = (e: Any) =>
  toast(typeof e === 'string' ? e : e?.message || 'Something went wrong — please try again', 'err');
