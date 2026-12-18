import { useEffect, useState } from 'react';

/** Dark/light theme: persisted in localStorage, first visit follows the OS.
 *  The pre-paint script in index.html sets html[data-theme] before React loads. */
export function currentTheme(): 'dark' | 'light' {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}
function savedTheme(): 'dark' | 'light' | null {
  try {
    const t = localStorage.getItem('sg-theme');
    return t === 'dark' || t === 'light' ? t : null;
  } catch { return null; }
}
let animTimer: any = null;
export function applyTheme(t: 'dark' | 'light', persist = true) {
  const root = document.documentElement;
  root.classList.add('sg-theme-anim');
  root.dataset.theme = t;
  root.style.colorScheme = t;
  if (persist) { try { localStorage.setItem('sg-theme', t); } catch { /* private mode */ } }
  clearTimeout(animTimer);
  animTimer = setTimeout(() => root.classList.remove('sg-theme-anim'), 350);
  window.dispatchEvent(new CustomEvent('sg-theme-change', { detail: t }));
}

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<'dark' | 'light'>(() =>
    typeof document !== 'undefined' ? currentTheme() : 'light');
  useEffect(() => {
    const h = (e: any) => setTheme(e.detail);
    window.addEventListener('sg-theme-change', h);
    /* Follow the OS while the user has never made an explicit choice. */
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onOs = () => { if (!savedTheme()) applyTheme(mq.matches ? 'dark' : 'light', false); };
    mq.addEventListener?.('change', onOs);
    /* Keep open tabs in sync. */
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'sg-theme' && (e.newValue === 'dark' || e.newValue === 'light')
        && e.newValue !== currentTheme()) applyTheme(e.newValue, false);
    };
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('sg-theme-change', h);
      mq.removeEventListener?.('change', onOs);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" className={`sg-theme-toggle ${className}`}
      role="switch" aria-checked={theme === 'dark'}
      aria-label="Dark mode" title={`Switch to ${next} mode`}
      onClick={() => { applyTheme(next); setTheme(next); }}>
      <span className="knob" aria-hidden>
        <svg className="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
          <circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" />
          <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8" />
        </svg>
        <svg className="moon" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <path d="M20.6 14.2A8.8 8.8 0 0 1 9.8 3.4a.6.6 0 0 0-.8-.8 10.5 10.5 0 1 0 12.4 12.4.6.6 0 0 0-.8-.8Z" />
        </svg>
      </span>
    </button>
  );
}
