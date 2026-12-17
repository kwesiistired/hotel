import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { EmptyState } from '../components/Primitives';
import { formatDateTime } from '../utils/format';

function categoryForAction(action = '') {
  if (action.startsWith('login.') || action.startsWith('2fa.')) return 'auth';
  if (action.startsWith('user.') || action.startsWith('role.') || action.startsWith('credentials.')) {
    return 'users';
  }
  if (action.startsWith('booking.')) return 'bookings';
  if (action.startsWith('config.')) return 'config';
  return 'other';
}

function pillClassForAction(action = '') {
  if (action.includes('failed') || action.includes('delete')) return 'pill-danger';
  if (action.includes('ok') || action.includes('enabled') || action.includes('create')) return 'pill-sage';
  if (action.includes('restore') || action.includes('change')) return 'pill-amber';
  return 'pill-slate';
}

export function AuditView({ data }) {
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');

  const audit = data.audit || [];

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return audit.filter((entry) => {
      if (category !== 'all' && categoryForAction(entry.action) !== category) return false;
      if (!q) return true;
      return (
        String(entry.action || '').toLowerCase().includes(q) ||
        String(entry.detail || '').toLowerCase().includes(q)
      );
    });
  }, [audit, category, query]);

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Operational Audit Trail</p>
          <h1 className="display-title">Activity Log</h1>
          <p className="display-subtitle">
            Latest 30 authentication, role-change, booking, and configuration events recorded server-side.
          </p>
        </div>

        <div className="input-box" style={{ minWidth: 230 }}>
          <Search size={14} color="var(--mute)" style={{ marginRight: 8 }} />
          <input
            className="input-el"
            style={{ padding: '8px 0', fontSize: 13 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter action or detail…"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 2 }}
              aria-label="Clear audit search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="chip-group" style={{ marginBottom: 18 }}>
        {[
          ['all', 'All events'],
          ['auth', 'Auth & 2FA'],
          ['users', 'Users & Vault'],
          ['bookings', 'Bookings'],
          ['config', 'Config'],
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setCategory(key)}
            className={`chip ${category === key ? 'active' : ''}`}
          >
            {label}
          </button>
        ))}
      </div>

      {filtered.length ? (
        <div className="card">
          <div className="data-table-wrap">
            <table className="data-table responsive-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Detail / Target</th>
                  <th>Recorded At</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((entry) => (
                  <tr key={entry.id}>
                    <td data-label="Event">
                      <span className={`pill ${pillClassForAction(entry.action)}`}>
                        {entry.action}
                      </span>
                    </td>
                    <td data-label="Detail" style={{ color: 'var(--ink-soft)' }}>
                      {entry.detail ||
                        (entry.target ? `Target ${String(entry.target).slice(0, 12)}…` : '—')}
                    </td>
                    <td data-label="Recorded" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--mute)' }}>
                      {formatDateTime(entry.at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No matching audit events"
          message="Adjust your category or search query to inspect logged events."
        />
      )}
    </div>
  );
}
