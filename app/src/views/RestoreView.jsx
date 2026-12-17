import React, { useState } from 'react';
import { History, Plus, RotateCcw } from 'lucide-react';
import { EmptyState, useConfirm, useToast } from '../components/Primitives';
import { formatDateTime } from '../utils/format';

export function RestoreView({ data, act }) {
  const { notify } = useToast();
  const { confirm } = useConfirm();
  const [busy, setBusy] = useState(false);

  const snapshots = data.snapshots || [];

  const createSnapshot = async () => {
    setBusy(true);
    const ok = await act('config.snapshot');
    setBusy(false);
    if (ok) notify('Permissions snapshot saved.');
  };

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">RBAC Configuration</p>
          <h1 className="display-title">Restore Points</h1>
          <p className="display-subtitle">
            {data.me.role === 'auditor'
              ? 'Snapshots capture role permissions only. Auditor restores never modify admin permissions or data tables.'
              : 'Snapshots capture role permissions only. Users, rooms, bookings, and audit records are never touched.'}
          </p>
        </div>

        <button type="button" disabled={busy} onClick={createSnapshot} className="btn btn-primary">
          <Plus size={15} />
          <span>{busy ? 'Saving…' : 'Create restore point'}</span>
        </button>
      </div>

      {snapshots.length ? (
        <div className="card">
          <div className="data-table-wrap">
            <table className="data-table responsive-table">
              <thead>
                <tr>
                  <th>Snapshot</th>
                  <th>Scope</th>
                  <th>Created</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {snapshots.map((snap) => (
                  <tr key={snap.id}>
                    <td data-label="Snapshot">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <History size={16} color="var(--accent)" />
                        <span style={{ fontWeight: 600 }}>Snapshot #{snap.id}</span>
                      </div>
                    </td>
                    <td data-label="Scope">
                      <span className="pill pill-accent">Permissions Table</span>
                    </td>
                    <td data-label="Created" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--mute)' }}>
                      {formatDateTime(snap.created_at)}
                    </td>
                    <td data-no-label="true" style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() =>
                          confirm({
                            title: `Restore Snapshot #${snap.id}?`,
                            message:
                              'Role permissions will revert to this saved configuration. User accounts, rooms, and bookings remain untouched.',
                            confirmLabel: 'Restore permissions',
                            onConfirm: async () => {
                              const ok = await act('config.restore', { snapshot_id: snap.id });
                              if (ok) notify(`Restored permissions to Snapshot #${snap.id}.`);
                            },
                          })
                        }
                      >
                        <RotateCcw size={13} />
                        <span>Restore rules</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No restore points yet"
          message="Create a configuration snapshot before changing role permissions so you can revert cleanly."
        />
      )}
    </div>
  );
}
