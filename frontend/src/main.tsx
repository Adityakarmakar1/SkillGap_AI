import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './theme.css';

/* A render crash in any page must never leave a blank screen mid-demo:
   show a recoverable message with reload / sign-out-and-reload. */
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    const dark = document.documentElement.dataset.theme === 'dark';
    const btn: React.CSSProperties = {
      padding: '10px 18px', borderRadius: 10, border: 0, cursor: 'pointer',
      fontWeight: 600, fontSize: 14, background: '#6d28d9', color: '#fff',
    };
    return (
      <div style={{
        minHeight: '100dvh', display: 'flex', flexDirection: 'column', gap: 14,
        alignItems: 'center', justifyContent: 'center', padding: 24, textAlign: 'center',
        background: dark ? '#130c33' : '#eef0ff', color: dark ? '#f3f0ff' : '#241055',
        fontFamily: 'Inter, ui-sans-system, system-ui, sans-serif',
      }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>Something went wrong</h1>
        <p style={{ margin: 0, maxWidth: 420, opacity: 0.85 }}>
          The page hit an unexpected error. Reloading usually fixes it — your data is safe.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button style={btn} onClick={() => window.location.reload()}>Reload</button>
          <button style={{ ...btn, background: 'transparent', color: 'inherit', border: '1.5px solid currentColor' }}
            onClick={() => {
              try { localStorage.removeItem('sg_token'); sessionStorage.removeItem('sg_token'); } catch { /* ignore */ }
              window.location.reload();
            }}>Sign out and reload</button>
        </div>
      </div>
    );
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}
