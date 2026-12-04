import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { initPrivacyAnalytics } from './analytics/privacyAnalytics';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class StudioErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Terjadi kesalahan tak terduga pada studio.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('LBP Studio runtime error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f6f5f1] p-6 text-[#0a0f1e]">
          <div className="max-w-md w-full rounded-2xl border border-[#ddd8cd] bg-white p-6 space-y-4">
            <h1 className="text-lg font-bold">LBP Reels Studio — Pemulihan</h1>
            <p className="text-sm text-[#545b6b] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="rounded-lg bg-[#0a0f1e] px-4 py-2 text-xs font-semibold text-white hover:bg-[#192340]"
            >
              Muat Ulang Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener(
    'error',
    (event: ErrorEvent) => {
      // Ignore sanitized cross-origin noise (extensions / external frames) that carries no filename, line, or Error object;
      // all real same-origin app errors always carry filename/lineno/error and remain completely visible.
      if (event.message === 'Script error.' && !event.filename && event.lineno === 0 && !event.error) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    },
    true
  );
}

try {
  initPrivacyAnalytics();
} catch {
  // Never block startup in restricted preview frames
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <StudioErrorBoundary>
      <App />
    </StudioErrorBoundary>
  );
}

try {
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const sw = navigator.serviceWorker;
    if (import.meta.env.PROD) {
      window.addEventListener('load', () => {
        try {
          sw?.register('./sw.js').catch(() => undefined);
        } catch {
          // Ignore SW registration failure in restricted preview frames
        }
      });
    } else if (typeof sw?.getRegistrations === 'function') {
      // In dev mode, asynchronously clear any previously registered SW so Vite never serves stale /src/* modules
      sw.getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => undefined);
      try {
        if ('caches' in window && window.caches && typeof window.caches.keys === 'function') {
          window.caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
            .catch(() => undefined);
        }
      } catch {
        // Ignore partitioned CacheStorage SecurityError inside cross-origin iframes
      }
    }
  }
} catch {
  // Ignore synchronous SecurityError when accessing navigator.serviceWorker in restricted iframes
}
