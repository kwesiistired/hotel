import React, { useMemo, useState } from 'react';
import { Archive, Search, UserPlus, X } from 'lucide-react';
import { EmptyState, Field, useConfirm, useToast } from '../components/Primitives';
import {
  ROLES,
  STAFF_ROLES,
  formatDateTime,
  initials,
  rolePillClass,
} from '../utils/format';

export function PeopleView({ data, act }) {
  const { notify } = useToast();
  const { confirm } = useConfirm();

  const [tab, setTab] = useState('active'); // 'active' | 'deleted'
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [editingUserId, setEditingUserId] = useState(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    role: 'receptionist',
  });

  const actorRole = data.me.role;
  const isAdmin = actorRole === 'admin';
  const canManageStaff = actorRole === 'admin' || actorRole === 'auditor';
  const hasDeleted = Array.isArray(data.deleted);

  const users = data.users || [];
  const deleted = data.deleted || [];

  const filteredActive = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.roles?.name !== roleFilter) return false;
      if (!q) return true;
      return (
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q)
      );
    });
  }, [query, roleFilter, users]);

  const filteredDeleted = useMemo(() => {
    const q = query.trim().toLowerCase();
    return deleted.filter((u) => {
      if (!q) return true;
      return (
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q)
      );
    });
  }, [deleted, query]);

  const inviteRoles = isAdmin ? STAFF_ROLES : STAFF_ROLES.filter((r) => r !== 'admin');

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.full_name.trim() || !form.email.trim()) {
      notify('Full name and email are required.', 'err');
      return;
    }
    if (form.password.length < 10) {
      notify('Temporary password must be at least 10 characters.', 'err');
      return;
    }
    setCreating(true);
    const ok = await act('user.create', {
      full_name: form.full_name.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role,
    });
    setCreating(false);
    if (ok) {
      setForm({ full_name: '', email: '', password: '', role: 'receptionist' });
      notify('Staff member invited.');
    }
  };

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Directory &amp; Access</p>
          <h1 className="display-title">People &amp; Roles</h1>
          <p className="display-subtitle">
            {actorRole === 'auditor'
              ? 'Auditor view: manage non-admin staff while admin accounts and role assignments remain protected.'
              : 'Staff directory, role assignments, and archived user preservation.'}
          </p>
        </div>

        {hasDeleted ? (
          <div className="nav-pills">
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`nav-pill ${tab === 'active' ? 'active' : ''}`}
            >
              <span>Active ({users.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('deleted')}
              className={`nav-pill ${tab === 'deleted' ? 'active' : ''}`}
            >
              <span>Archived ({deleted.length})</span>
            </button>
          </div>
        ) : null}
      </div>

      <div className={canManageStaff ? 'master-detail' : undefined}>
        {/* Left: Directory */}
        <div>
          <div
            className="card"
            style={{
              padding: '14px 16px',
              marginBottom: 16,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div className="input-box" style={{ minWidth: 220, flex: '1 1 240px' }}>
              <Search size={14} color="var(--mute)" style={{ marginRight: 8 }} />
              <input
                className="input-el"
                style={{ padding: '7px 0', fontSize: 13 }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or email…"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 2 }}
                  aria-label="Clear people search"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            {tab === 'active' ? (
              <div className="chip-group">
                {['all', ...ROLES].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`chip ${roleFilter === r ? 'active' : ''}`}
                    style={{ padding: '5px 11px', fontSize: 12 }}
                  >
                    {r === 'all' ? 'All roles' : r}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {tab === 'active' ? (
            filteredActive.length ? (
              <div className="card">
                <div className="data-table-wrap">
                  <table className="data-table responsive-table">
                    <thead>
                      <tr>
                        <th>Member</th>
                        <th>Role</th>
                        {canManageStaff ? <th style={{ textAlign: 'right' }}>Actions</th> : null}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredActive.map((person) => {
                        const roleName = person.roles?.name || 'guest';
                        const isSelf = person.email === data.me.email;
                        const canArchive =
                          canManageStaff && !isSelf && !(actorRole === 'auditor' && roleName === 'admin');

                        return (
                          <React.Fragment key={person.id}>
                            <tr>
                              <td data-label="Member">
                                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                                  <div className="avatar-circle">{initials(person.full_name)}</div>
                                  <div style={{ textAlign: 'left' }}>
                                    <div style={{ fontWeight: 600 }}>
                                      {person.full_name}
                                      {isSelf ? (
                                        <span style={{ color: 'var(--accent)', fontSize: 11.5, marginLeft: 6 }}>
                                          (you)
                                        </span>
                                      ) : null}
                                    </div>
                                    <div style={{ fontSize: 12, color: 'var(--mute)' }}>{person.email}</div>
                                  </div>
                                </div>
                              </td>
                              <td data-label="Role">
                                <span className={`pill ${rolePillClass(roleName)}`}>{roleName}</span>
                              </td>
                              {canManageStaff ? (
                                <td data-no-label="true" style={{ textAlign: 'right' }}>
                                  <div style={{ display: 'inline-flex', gap: 6 }}>
                                    {isAdmin ? (
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() =>
                                          setEditingUserId(editingUserId === person.id ? null : person.id)
                                        }
                                      >
                                        {editingUserId === person.id ? 'Close' : 'Role'}
                                      </button>
                                    ) : null}
                                    {canArchive ? (
                                      <button
                                        type="button"
                                        className="btn btn-danger btn-sm"
                                        onClick={() =>
                                          confirm({
                                            title: `Archive ${person.full_name}?`,
                                            message:
                                              'This moves the account to Deleted Users while keeping booking history intact.',
                                            confirmLabel: 'Archive user',
                                            danger: true,
                                            onConfirm: async () => {
                                              const ok = await act('user.delete', { user_id: person.id });
                                              if (ok) notify(`${person.full_name} archived.`);
                                            },
                                          })
                                        }
                                      >
                                        <Archive size={13} />
                                        <span>Archive</span>
                                      </button>
                                    ) : null}
                                  </div>
                                </td>
                              ) : null}
                            </tr>
                            {editingUserId === person.id ? (
                              <tr>
                                <td data-no-label="true" colSpan={3} style={{ background: 'var(--bg)' }}>
                                  <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                                    <span style={{ fontSize: 12, color: 'var(--mute)', fontWeight: 600 }}>
                                      Reassign role:
                                    </span>
                                    {ROLES.filter((r) => r !== roleName).map((r) => (
                                      <button
                                        key={r}
                                        type="button"
                                        className="chip"
                                        onClick={async () => {
                                          setEditingUserId(null);
                                          const ok = await act('role.change', {
                                            user_id: person.id,
                                            role: r,
                                          });
                                          if (ok) notify(`${person.full_name} is now ${r}.`);
                                        }}
                                      >
                                        Make {r}
                                      </button>
                                    ))}
                                  </div>
                                </td>
                              </tr>
                            ) : null}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <EmptyState title="No matching users" message="Adjust your search or role filter." />
            )
          ) : filteredDeleted.length ? (
            <div className="card">
              <div className="data-table-wrap">
                <table className="data-table responsive-table">
                  <thead>
                    <tr>
                      <th>Archived User</th>
                      <th>Former Role</th>
                      <th>Archived By</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredDeleted.map((person) => (
                      <tr key={person.id}>
                        <td data-label="User">
                          <div style={{ fontWeight: 600 }}>{person.full_name}</div>
                          <div style={{ fontSize: 12, color: 'var(--mute)' }}>{person.email}</div>
                        </td>
                        <td data-label="Former Role">
                          <span className={`pill ${rolePillClass(person.role)}`}>
                            {person.role || 'unknown'}
                          </span>
                        </td>
                        <td data-label="Archived By" style={{ fontSize: 13 }}>{person.deleted_by_name}</td>
                        <td data-label="Timestamp" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--mute)' }}>
                          {formatDateTime(person.deleted_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No archived accounts"
              message="Deleted user records are preserved here with actor and timestamp details."
            />
          )}
        </div>

        {/* Right: Invite Staff Form */}
        {canManageStaff ? (
          <aside className="inspector-sticky">
            <div className="card card-pad">
              <p className="eyebrow">Provisioning</p>
              <h2 className="card-title" style={{ marginBottom: 4 }}>
                Invite staff member
              </h2>
              <p className="card-note" style={{ marginBottom: 18 }}>
                Passwords are salted and hashed with Argon2id on the server.
              </p>

              <form onSubmit={handleCreate}>
                <Field
                  label="Full Name"
                  value={form.full_name}
                  onChange={(v) => setForm((p) => ({ ...p, full_name: v }))}
                  placeholder="Jordan Vance"
                />
                <Field
                  label="Email Address"
                  type="email"
                  value={form.email}
                  onChange={(v) => setForm((p) => ({ ...p, email: v }))}
                  placeholder="jordan@hotel.com"
                />
                <Field
                  label="Temporary Password"
                  hint={`${form.password.length}/10+ chars`}
                  type="password"
                  value={form.password}
                  onChange={(v) => setForm((p) => ({ ...p, password: v }))}
                  placeholder="Minimum 10 characters"
                />

                <div className="field">
                  <span className="field-label">Access Role</span>
                  <div className="chip-group" style={{ marginTop: 4 }}>
                    {inviteRoles.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, role: r }))}
                        className={`chip ${form.role === r ? 'active' : ''}`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <button type="submit" disabled={creating} className="btn btn-primary btn-full">
                  <UserPlus size={15} />
                  <span>{creating ? 'Creating…' : 'Create staff account'}</span>
                </button>
              </form>
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
