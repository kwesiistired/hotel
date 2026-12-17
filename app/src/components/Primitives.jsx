import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Moon, Sun, X } from 'lucide-react';

/* ---------------- Theme Context ---------------- */

const ThemeContext = createContext({ theme: 'light', toggleTheme: () => {} });

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = window.localStorage.getItem('maison-h-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#151311' : '#f6f2ea');
    try {
      window.localStorage.setItem('maison-h-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={toggleTheme}
      aria-label="Toggle color theme"
      title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
    >
      {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
      <span className="topbar-action-label">{theme === 'light' ? 'Dusk' : 'Daylight'}</span>
    </button>
  );
}

/* ---------------- Toast Context ---------------- */

const ToastContext = createContext({ notify: () => {} });

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, kind = 'ok') => {
    const id = Date.now();
    setToast({ id, message, kind });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3600);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      {toast ? (
        <div className="toast-banner" role="status">
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: 99,
              background: toast.kind === 'err' ? '#e26d6d' : '#5cb098',
            }}
          />
          <span>{toast.message}</span>
        </div>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

/* ---------------- Confirm Modal ---------------- */

const ConfirmContext = createContext({ confirm: () => {} });

export function ConfirmProvider({ children }) {
  const [dialog, setDialog] = useState(null);

  const confirm = useCallback(
    ({ title = 'Confirm action', message, confirmLabel = 'Confirm', danger = false, onConfirm }) => {
      setDialog({ title, message, confirmLabel, danger, onConfirm });
    },
    []
  );

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {dialog ? (
        <div className="modal-backdrop" onClick={() => setDialog(null)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span className="eyebrow" style={{ margin: 0, color: dialog.danger ? 'var(--danger)' : 'var(--accent)' }}>
                Confirmation
              </span>
              <button
                type="button"
                onClick={() => setDialog(null)}
                style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 4 }}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <h3 className="card-title" style={{ marginBottom: 8 }}>{dialog.title}</h3>
            <p className="card-note" style={{ marginBottom: 22 }}>{dialog.message}</p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDialog(null)}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-sm ${dialog.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  const fn = dialog.onConfirm;
                  setDialog(null);
                  if (fn) fn();
                }}
              >
                {dialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  return useContext(ConfirmContext);
}

/* ---------------- Field & Empty ---------------- */

export function Field({ label, hint, type = 'text', value, onChange, placeholder, minLength, maxLength, autoComplete }) {
  const [show, setShow] = useState(false);
  const isPassword = type === 'password';

  return (
    <label className="field">
      {label ? (
        <div className="field-top">
          <span className="field-label">{label}</span>
          {hint ? <span className="field-hint">{hint}</span> : null}
        </div>
      ) : null}
      <div className="input-box">
        <input
          className="input-el"
          type={isPassword && show ? 'text' : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          minLength={minLength}
          maxLength={maxLength}
          autoComplete={autoComplete}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--mute)',
              cursor: 'pointer',
              display: 'inline-flex',
              padding: 4,
            }}
            aria-label={show ? 'Hide password' : 'Show password'}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        ) : null}
      </div>
    </label>
  );
}

export function EmptyState({ title, message }) {
  return (
    <div
      style={{
        border: '1px dashed var(--border-strong)',
        borderRadius: 'var(--radius-md)',
        padding: '32px 20px',
        textAlign: 'center',
        background: 'var(--bg)',
      }}
    >
      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 19, fontWeight: 500, marginBottom: 6 }}>
        {title}
      </div>
      <div style={{ fontSize: 13.5, color: 'var(--mute)', maxWidth: 420, margin: '0 auto', lineHeight: 1.5 }}>
        {message}
      </div>
    </div>
  );
}

export async function copyToClipboard(value, notify) {
  try {
    await navigator.clipboard.writeText(String(value));
    notify('Copied to clipboard.');
  } catch {
    notify('Unable to copy automatically — please select and copy.', 'err');
  }
}

export function CheckMark() {
  return <Check size={14} />;
}
