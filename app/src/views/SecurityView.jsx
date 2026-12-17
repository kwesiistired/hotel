import React, { useMemo, useState } from 'react';
import { Copy, KeyRound, Lock, Search, ShieldCheck } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { apiCall } from '../api/client';
import { Field, copyToClipboard, useToast } from '../components/Primitives';

export function SecurityView({ data, load }) {
  const { notify } = useToast();

  const [setup, setSetup] = useState(null);
  const [starting, setStarting] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [code, setCode] = useState('');

  const [credentials, setCredentials] = useState(null);
  const [loadingCreds, setLoadingCreds] = useState(false);
  const [credQuery, setCredQuery] = useState('');

  const startSetup = async () => {
    setStarting(true);
    try {
      const res = await apiCall('totp.setup');
      setSetup(res);
    } catch (err) {
      notify(err.message, 'err');
    }
    setStarting(false);
  };

  const activateTotp = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      notify('Enter the 6-digit authenticator code.', 'err');
      return;
    }
    setEnabling(true);
    try {
      await apiCall('totp.enable', { code });
      setSetup(null);
      setCode('');
      await load();
      notify('Two-factor authentication activated.');
    } catch (err) {
      notify(err.message, 'err');
    }
    setEnabling(false);
  };

  const fetchCredentials = async () => {
    setLoadingCreds(true);
    try {
      const res = await apiCall('credentials.list');
      setCredentials(res);
    } catch (err) {
      notify(err.message, 'err');
    }
    setLoadingCreds(false);
  };

  const filteredCreds = useMemo(() => {
    const list = credentials?.users || [];
    const q = credQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.roles?.name || '').toLowerCase().includes(q)
    );
  }, [credQuery, credentials]);

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Account &amp; Vault Security</p>
          <h1 className="display-title">Security Center</h1>
          <p className="display-subtitle">
            Manage two-factor authenticator protection and inspect server-side credential hashing guarantees.
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: data.creds ? 'repeat(auto-fit, minmax(340px, 1fr))' : '1fr',
          gap: 22,
          alignItems: 'start',
        }}
      >
        {/* Two-Factor Authentication */}
        <section className="card card-pad">
          <div className="card-header">
            <div>
              <h2 className="card-title">Two-Factor Authentication</h2>
              <p className="card-note">
                RFC 6238 30-second TOTP codes encrypted at rest with AES-256-GCM.
              </p>
            </div>
            <span className={`pill ${data.me.totp ? 'pill-sage' : 'pill-amber'}`}>
              {data.me.totp ? 'Enabled' : 'Not Active'}
            </span>
          </div>

          {data.me.totp ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: 16,
                borderRadius: 'var(--radius-md)',
                background: 'var(--sage-soft)',
                color: 'var(--sage)',
              }}
            >
              <ShieldCheck size={20} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Workspace protected with 2FA</div>
                <div style={{ fontSize: 13, marginTop: 3, opacity: 0.9 }}>
                  Every sign-in for {data.me.email} requires a current 6-digit authenticator code.
                </div>
              </div>
            </div>
          ) : setup ? (
            <form onSubmit={activateTotp}>
              <p style={{ fontSize: 13.5, color: 'var(--ink-soft)', marginTop: 0 }}>
                1. Scan this QR code with Google Authenticator, Authy, 1Password, or any TOTP app.
              </p>
              <div
                style={{
                  background: '#ffffff',
                  padding: 16,
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border)',
                  display: 'inline-block',
                  marginBottom: 16,
                }}
              >
                <QRCodeSVG value={setup.uri} size={176} />
              </div>

              <Field
                label="2. Enter 6-Digit Verification Code"
                value={code}
                onChange={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                maxLength={6}
              />

              <div style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
                <button type="submit" disabled={enabling} className="btn btn-primary">
                  {enabling ? 'Activating…' : 'Activate 2FA'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => {
                    setSetup(null);
                    setCode('');
                  }}
                >
                  Cancel
                </button>
              </div>

              <div
                style={{
                  padding: 14,
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--bg)',
                  border: '1px solid var(--border)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                  }}
                >
                  <span className="field-label">Manual Setup Key</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => copyToClipboard(setup.secret, notify)}
                  >
                    <Copy size={12} />
                    <span>Copy</span>
                  </button>
                </div>
                <code
                  style={{
                    fontFamily: 'var(--font-mono)',
                    fontSize: 13.5,
                    color: 'var(--accent)',
                    wordBreak: 'break-all',
                  }}
                >
                  {setup.secret}
                </code>
              </div>
            </form>
          ) : (
            <button type="button" disabled={starting} onClick={startSetup} className="btn btn-primary">
              <KeyRound size={15} />
              <span>{starting ? 'Generating secret…' : 'Set up two-factor authentication'}</span>
            </button>
          )}
        </section>

        {/* Credential Security Vault (admin & auditor) */}
        {data.creds ? (
          <section className="card card-pad">
            <div className="card-header">
              <div>
                <h2 className="card-title">Credential Security Vault</h2>
                <p className="card-note">
                  Audit-only verification view. Plaintext passwords are never stored or exposed.
                </p>
              </div>
              <span className="pill pill-slate">Argon2id</span>
            </div>

            <div className="chip-group" style={{ marginBottom: 16 }}>
              <span className="pill pill-neutral">Memory: 19 MiB</span>
              <span className="pill pill-neutral">16-byte Unique Salt</span>
              <span className="pill pill-neutral">HMAC-SHA256 Pepper</span>
            </div>

            <div
              style={{
                padding: 16,
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg)',
                border: '1px solid var(--border)',
                marginBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                <Lock
                  size={15}
                  color={credentials?.pepper_configured === false ? 'var(--danger)' : 'var(--sage)'}
                />
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>
                  {credentials
                    ? credentials.pepper_configured
                      ? 'Server pepper configured · secret hidden'
                      : 'Server pepper not configured'
                    : 'Server pepper status checked on load'}
                </span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--mute)' }}>
                Only a short SHA-256 fingerprint is returned to confirm pepper presence without leaking the key.
              </div>
              {credentials?.pepper_fingerprint ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: 10,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border)',
                  }}
                >
                  <code style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--accent)' }}>
                    Fingerprint · {credentials.pepper_fingerprint}
                  </code>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => copyToClipboard(credentials.pepper_fingerprint, notify)}
                  >
                    <Copy size={12} />
                    <span>Copy</span>
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              disabled={loadingCreds}
              onClick={fetchCredentials}
              className="btn btn-primary"
            >
              {loadingCreds
                ? 'Loading credential records…'
                : credentials
                ? 'Refresh credential records'
                : 'Load credential records'}
            </button>

            {credentials ? (
              <div style={{ marginTop: 20 }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <span style={{ fontSize: 13, fontWeight: 600 }}>
                    {credentials.users?.length || 0} accounts · {credentials.algorithm}
                  </span>
                  <div className="input-box" style={{ minWidth: 190 }}>
                    <Search size={13} color="var(--mute)" style={{ marginRight: 6 }} />
                    <input
                      className="input-el"
                      style={{ padding: '6px 0', fontSize: 12.5 }}
                      value={credQuery}
                      onChange={(e) => setCredQuery(e.target.value)}
                      placeholder="Filter accounts…"
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 10 }}>
                  {filteredCreds.map((person) => (
                    <div
                      key={person.id}
                      style={{
                        border: '1px solid var(--border)',
                        borderRadius: 'var(--radius-md)',
                        padding: 14,
                        background: 'var(--bg)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          marginBottom: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                            {person.full_name}{' '}
                            <span style={{ color: 'var(--mute)', fontWeight: 400 }}>
                              · {person.roles?.name}
                            </span>
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--mute)' }}>{person.email}</div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => copyToClipboard(person.password_hash, notify)}
                        >
                          <Copy size={12} />
                          <span>Copy hash</span>
                        </button>
                      </div>

                      <div className="field-label" style={{ marginBottom: 2 }}>
                        Password Hash
                      </div>
                      <code
                        style={{
                          display: 'block',
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          color: 'var(--ink-soft)',
                          wordBreak: 'break-all',
                          marginBottom: 8,
                        }}
                      >
                        {person.password_hash}
                      </code>
                      <div className="field-label" style={{ marginBottom: 2 }}>
                        Unique Salt
                      </div>
                      <code
                        style={{
                          display: 'block',
                          fontFamily: 'var(--font-mono)',
                          fontSize: 11,
                          color: 'var(--accent)',
                          wordBreak: 'break-all',
                        }}
                      >
                        {person.salt}
                      </code>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}
      </div>
    </div>
  );
}
