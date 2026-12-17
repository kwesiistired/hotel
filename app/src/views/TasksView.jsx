import React, { useMemo, useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { EmptyState, useToast } from '../components/Primitives';

export function TasksView({ data, act }) {
  const { notify } = useToast();
  const [filter, setFilter] = useState('all');
  const [busyId, setBusyId] = useState(null);

  const tasks = data.tasks || [];
  const doneCount = tasks.filter((t) => t.done).length;
  const openCount = tasks.length - doneCount;
  const pct = tasks.length ? Math.round((doneCount * 100) / tasks.length) : 100;

  const visible = useMemo(() => {
    return [...tasks]
      .filter((t) => {
        if (filter === 'open') return !t.done;
        if (filter === 'done') return t.done;
        return true;
      })
      .sort((a, b) => Number(Boolean(a.done)) - Number(Boolean(b.done)));
  }, [filter, tasks]);

  const completeTask = async (task) => {
    setBusyId(task.id);
    const ok = await act('task.done', { id: task.id });
    setBusyId(null);
    if (ok) notify(`Room ${task.rooms?.number || task.room_id} task marked complete.`);
  };

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Housekeeping Dispatch</p>
          <h1 className="display-title">Service &amp; Turnover</h1>
          <p className="display-subtitle">
            Keep rooms crisp between departures and arrivals. Open tasks are prioritized at the top.
          </p>
        </div>

        <div className="chip-group">
          {[
            ['all', `All (${tasks.length})`],
            ['open', `Open (${openCount})`],
            ['done', `Completed (${doneCount})`],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`chip ${filter === key ? 'active' : ''}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tasks.length > 0 ? (
        <div className="card card-pad" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 14 }}>
              <Sparkles size={15} color="var(--accent)" />
              <span>Shift Progress</span>
            </div>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5, color: 'var(--mute)' }}>
              {doneCount} of {tasks.length} completed ({pct}%)
            </span>
          </div>
          <div
            style={{
              height: 8,
              borderRadius: 999,
              background: 'var(--bg-elevated)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${pct}%`,
                height: '100%',
                borderRadius: 999,
                background: pct === 100 ? 'var(--sage)' : 'var(--accent)',
                transition: 'width 0.35s ease',
              }}
            />
          </div>
        </div>
      ) : null}

      {visible.length ? (
        <div className="card">
          <div className="data-table-wrap">
            <table className="data-table responsive-table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Task Description</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id}>
                    <td data-label="Room" style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 500 }}>
                      {t.rooms?.number || t.room_id}
                    </td>
                    <td
                      data-label="Task"
                      style={{
                        textDecoration: t.done ? 'line-through' : 'none',
                        color: t.done ? 'var(--mute)' : 'var(--ink)',
                        fontWeight: 500,
                      }}
                    >
                      {t.task}
                    </td>
                    <td data-label="Status">
                      <span className={`pill ${t.done ? 'pill-sage' : 'pill-amber'}`}>
                        {t.done ? 'Completed' : 'Pending'}
                      </span>
                    </td>
                    <td data-no-label="true" style={{ textAlign: 'right' }}>
                      {t.done ? (
                        <span style={{ fontSize: 12, color: 'var(--sage)', fontWeight: 600 }}>Done</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === t.id}
                          onClick={() => completeTask(t)}
                          className="btn btn-primary btn-sm"
                        >
                          <Check size={14} />
                          <span>{busyId === t.id ? 'Saving…' : 'Mark done'}</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="Housekeeping queue is clear"
          message={
            tasks.length
              ? 'No tasks match the current filter.'
              : 'There are no pending housekeeping tasks.'
          }
        />
      )}
    </div>
  );
}
