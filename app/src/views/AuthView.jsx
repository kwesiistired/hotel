import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, ShieldCheck, Sparkles } from 'lucide-react';
import { apiCall, setSessionToken } from '../api/client';
import { Field, ThemeButton, useToast } from '../components/Primitives';

export function AuthView({ onLogin }) {
  const { notify } = useToast();
  const [mode, setMode] = useState('login'); // 'login' | 'register' | 'totp'
  const [form, setForm] = useState({ full_name: '', email: '', password: '', code: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showArchitecture, setShowArchitecture] = useState(false);

  const update = (key) => (val) => {
    setError('');
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy) return;

    const email = form.email.trim();
    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    if (mode === 'register' && !form.full_name.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!form.password || (mode === 'register' && form.password.length < 10)) {
      setError(
        mode === 'register'
          ? 'Password must be at least 10 characters.'
          : 'Please enter your password.'
      );
      return;
    }
    if (mode === 'totp' && form.code.length !== 6) {
      setError('Enter the 6-digit code from your authenticator app.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      if (mode === 'register') {
        await apiCall('register', {
          email,
          full_name: form.full_name.trim(),
          password: form.password,
        });
        setMode('login');
        setForm((prev) => ({ ...prev, full_name: '', code: '' }));
        notify('Guest profile created. Sign in to continue.');
      } else {
        const res = await apiCall('login', {
          email,
          password: form.password,
          ...(mode === 'totp' ? { code: form.code } : {}),
        });
        if (res.need_code) {
          setMode('totp');
        } else {
          setSessionToken(res.token);
          onLogin();
          return;
        }
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    }
    setBusy(false);
  };

  return (
    <div className="auth-shell editorial-canvas">
      {/* Left Editorial Showcase */}
      <aside className="auth-showcase">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: '10px 10px 4px 10px',
              background: '#f6f2ea',
              color: '#1c1917',
              display: 'grid',
              placeItems: 'center',
              fontFamily: 'var(--font-serif)',
              fontSize: 21,
              fontWeight: 600,
            }}
          >
            H
          </div>
          <div>
            <div style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 500 }}>
              Maison H
            </div>
            <div
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 10,
                letterSpacing: '0.16em',
                color: '#a89f93',
                textTransform: 'uppercase',
              }}
            >
              Hotel Management Suite
            </div>
          </div>
        </div>

        <div style={{ maxWidth: 520, margin: '48px 0' }}>
          {/* Minimalist Architectural Arch Motif */}
          <svg
            width="92"
            height="58"
            viewBox="0 0 92 58"
            fill="none"
            aria-hidden="true"
            style={{ marginBottom: 26, opacity: 0.9 }}
          >
            <path
              d="M6 56V29C6 15.7452 16.7452 5 30 5C43.2548 5 54 15.7452 54 29V56"
              stroke="#d47754"
              strokeWidth="1.5"
            />
            <path
              d="M22 56V32C22 23.1634 29.1634 16 38 16C46.8366 16 54 23.1634 54 32V56"
              stroke="#f6f2ea"
              strokeOpacity="0.4"
              strokeWidth="1.2"
            />
            <line x1="2" y1="56" x2="90" y2="56" stroke="#f6f2ea" strokeOpacity="0.28" strokeWidth="1.2" />
            <circle cx="72" cy="22" r="9" stroke="#5cb098" strokeWidth="1.4" />
          </svg>

          <p className="eyebrow" style={{ color: '#d47754' }}>
            Private House Operations
          </p>
          <h1
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(34px, 4.2vw, 52px)',
              fontWeight: 400,
              lineHeight: 1.06,
              letterSpacing: '-0.025em',
              margin: '0 0 18px',
            }}
          >
            Calm hospitality, <br />
            <em style={{ fontStyle: 'italic', color: '#e6d8c3' }}>orchestrated</em> in one ledger.
          </h1>
          <p style={{ color: '#b5ada1', fontSize: 15.5, lineHeight: 1.65, margin: 0 }}>
            Real-time room inventory, reservations, housekeeping dispatch, and role-governed audit controls backed by zero-trust Edge Functions.
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 16,
            paddingTop: 24,
            borderTop: '1px solid rgba(246, 242, 234, 0.12)',
          }}
        >
          {[
            ['Argon2id + Pepper', 'Server-only credential hashing'],
            ['AES-256-GCM 2FA', 'RFC 6238 authenticator lock'],
            ['Strict RBAC', 'Edge-enforced role policies'],
          ].map(([title, sub]) => (
            <div key={title}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: '#f6f2ea' }}>{title}</div>
              <div style={{ fontSize: 11.5, color: '#9b9184', marginTop: 3 }}>{sub}</div>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Form Pane */}
      <main className="auth-form-pane">
        <div style={{ position: 'absolute', top: 20, right: 24 }}>
          <ThemeButton />
        </div>

        <div className="card card-pad" style={{ width: '100%', maxWidth: 440, padding: 32 }}>
          {mode !== 'totp' ? (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 6,
                background: 'var(--bg-elevated)',
                padding: 4,
                borderRadius: 999,
                border: '1px solid var(--border)',
                marginBottom: 24,
              }}
            >
              {[
                ['login', 'Sign in'],
                ['register', 'Guest arrival'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setMode(key);
                    setError('');
                  }}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '8px 12px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    background: mode === key ? 'var(--surface)' : 'transparent',
                    color: mode === key ? 'var(--ink)' : 'var(--mute)',
                    boxShadow: mode === key ? 'var(--shadow-sm)' : 'none',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <p className="eyebrow">
            {mode === 'register'
              ? 'New Guest Profile'
              : mode === 'totp'
              ? 'Second Factor Check'
              : 'Staff & Guest Access'}
          </p>
          <h2 className="card-title" style={{ fontSize: 28, marginBottom: 6 }}>
            {mode === 'register'
              ? 'Create your stay profile'
              : mode === 'totp'
              ? 'Enter authenticator code'
              : 'Welcome back'}
          </h2>
          <p className="card-note" style={{ marginBottom: 22 }}>
            {mode === 'register'
              ? 'Reserve available rooms and keep your booking history in one place.'
              : mode === 'totp'
              ? 'Open your authenticator app and enter the current 6-digit verification code.'
              : 'Sign in with your property or guest credentials.'}
          </p>

          {error ? (
            <div
              role="alert"
              style={{
                background: 'var(--danger-soft)',
                border: '1px solid color-mix(in srgb, var(--danger) 35%, transparent)',
                color: 'var(--danger)',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                fontSize: 13,
                marginBottom: 16,
              }}
            >
              {error}
            </div>
          ) : null}

          <form onSubmit={handleSubmit}>
            {mode === 'register' ? (
              <Field
                label="Full Name"
                value={form.full_name}
                onChange={update('full_name')}
                placeholder="Clara Vance"
                autoComplete="name"
              />
            ) : null}

            {mode !== 'totp' ? (
              <>
                <Field
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={update('email')}
                  placeholder="name@hotel.com"
                  autoComplete="email"
                />
                <Field
                  label="Password"
                  hint={mode === 'register' ? '10+ characters' : undefined}
                  type="password"
                  value={form.password}
                  onChange={update('password')}
                  placeholder={mode === 'register' ? 'Create a strong password' : 'Enter password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                />
              </>
            ) : (
              <div>
                <Field
                  label="6-Digit TOTP Code"
                  value={form.code}
                  onChange={(v) => update('code')(v.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  maxLength={6}
                />
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setForm((p) => ({ ...p, code: '' }));
                    setError('');
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--mute)',
                    fontSize: 12.5,
                    fontWeight: 600,
                    cursor: 'pointer',
                    padding: '0 0 14px',
                  }}
                >
                  ← Use a different account
                </button>
              </div>
            )}

            <button type="submit" disabled={busy} className="btn btn-primary btn-full" style={{ marginTop: 4 }}>
              <span>
                {busy
                  ? 'Verifying…'
                  : mode === 'register'
                  ? 'Create guest profile'
                  : mode === 'totp'
                  ? 'Verify & Enter'
                  : 'Enter workspace'}
              </span>
              {!busy ? <ArrowRight size={15} /> : null}
            </button>
          </form>

          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={() => setShowArchitecture((s) => !s)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--mute)',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: 0,
              }}
            >
              <ShieldCheck size={14} color="var(--sage)" />
              <span>{showArchitecture ? 'Hide security architecture' : 'How credentials are verified'}</span>
            </button>

            {showArchitecture ? (
              <div
                style={{
                  marginTop: 12,
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                  display: 'grid',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--ink-soft)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Lock size={13} color="var(--accent)" />
                  <span>16-byte unique salt + server-side HMAC-SHA256 pepper</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Sparkles size={13} color="var(--sage)" />
                  <span>Argon2id (19 MiB) verified inside isolated Edge Function</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <KeyRound size={13} color="var(--amber)" />
                  <span>2-hour HS256 JWT + optional AES-256-GCM TOTP 2FA</span>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
