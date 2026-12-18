export type Any = any;
const BASE = '/api/v1';
export const getToken = () => localStorage.getItem('sg_token') || '';
export const setToken = (t: string) => t ? localStorage.setItem('sg_token', t) : localStorage.removeItem('sg_token');

async function parseErr(r: Response): Promise<string> {
  const j: Any = await r.json().catch(() => ({}));
  if (typeof j?.detail === 'string') return j.detail;
  if (Array.isArray(j?.detail)) return j.detail.map((d: Any) => d.msg || JSON.stringify(d)).join('; ');
  return j?.message || r.statusText || `Request failed (${r.status})`;
}

export async function api(path: string, opts: Any = {}): Promise<Any> {
  const isForm = opts.body instanceof FormData;
  const r = await fetch(BASE + path, {
    ...opts,
    headers: {
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...(opts.headers || {}),
    },
    body: isForm || typeof opts.body === 'string' || opts.body == null ? opts.body : JSON.stringify(opts.body),
  });
  if (r.status === 401) { setToken(''); window.dispatchEvent(new Event('sg-unauthorized')); }
  if (!r.ok) throw new Error(await parseErr(r));
  if (r.status === 204) return null;
  return r.json().catch(() => null);
}
export const get = (p: string) => api(p);
export const post = (p: string, body?: Any) => api(p, { method: 'POST', body: body ?? {} });
export const patch = (p: string, body: Any) => api(p, { method: 'PATCH', body });
export const put = (p: string, body: Any) => api(p, { method: 'PUT', body });
export const del = (p: string) => api(p, { method: 'DELETE' });

export async function download(path: string, filename: string) {
  const r = await fetch(BASE + path, { headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {} });
  if (!r.ok) throw new Error(await parseErr(r));
  const blob = await r.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function toast(msg: string, kind: 'ok' | 'err' = 'ok') {
  window.dispatchEvent(new CustomEvent('sg-toast', { detail: { msg, kind } }));
}
export const errToast = (e: Any) => toast(e?.message || String(e), 'err');
