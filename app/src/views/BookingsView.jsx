import React, { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { EmptyState } from '../components/Primitives';
import { diffNights, formatDateTime } from '../utils/format';

export function BookingsView({ data }) {
  const [query, setQuery] = useState('');
  const bookings = data.bookings || [];

  const roomById = useMemo(
    () => Object.fromEntries((data.rooms || []).map((r) => [r.id, r])),
    [data.rooms]
  );
  const userById = useMemo(
    () => Object.fromEntries((data.users || []).map((u) => [u.id, u])),
    [data.users]
  );

  const enriched = useMemo(
    () =>
      bookings.map((b) => {
        const room = roomById[b.room_id];
        const guest = userById[b.guest_id];
        const nights = diffNights(b.check_in, b.check_out);
        const total = room ? nights * Number(room.price || 0) : null;
        return {
          ...b,
          roomNumber: b.rooms?.number || room?.number || String(b.room_id || '—'),
          roomType: room?.type || '—',
          guestName: guest?.full_name || null,
          guestEmail: guest?.email || null,
          nights,
          total,
        };
      }),
    [bookings, roomById, userById]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter((b) =>
      [b.roomNumber, b.roomType, b.guestName, b.guestEmail, b.guest_id, b.status]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }, [enriched, query]);

  const totalNights = enriched.reduce((sum, b) => sum + b.nights, 0);
  const totalRevenue = enriched.reduce((sum, b) => sum + (b.total || 0), 0);

  return (
    <div>
      <div className="page-intro">
        <div>
          <p className="eyebrow">Stay Ledger</p>
          <h1 className="display-title">
            {data.me.role === 'guest' ? 'Your Stays' : 'Reservations Ledger'}
          </h1>
          <p className="display-subtitle">
            Complete arrival and departure schedule with calculated room-night totals.
          </p>
        </div>

        <div className="input-box" style={{ minWidth: 240 }}>
          <Search size={14} color="var(--mute)" style={{ marginRight: 8 }} />
          <input
            className="input-el"
            style={{ padding: '8px 0', fontSize: 13 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search room, guest, status…"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 2 }}
              aria-label="Clear booking search"
            >
              <X size={14} />
            </button>
          ) : null}
        </div>
      </div>

      <div className="vitals-strip">
        <div className="vital-cell">
          <span className="vital-label">Reservations</span>
          <span className="vital-value">{enriched.length}</span>
          <span className="vital-note">Recorded on ledger</span>
        </div>
        <div className="vital-cell">
          <span className="vital-label">Total Room Nights</span>
          <span className="vital-value" style={{ color: 'var(--sage)' }}>
            {totalNights}
          </span>
          <span className="vital-note">Across listed bookings</span>
        </div>
        <div className="vital-cell">
          <span className="vital-label">Projected Value</span>
          <span className="vital-value" style={{ color: 'var(--accent)' }}>
            ${totalRevenue}
          </span>
          <span className="vital-note">Computed from nightly rates</span>
        </div>
      </div>

      {filtered.length ? (
        <div className="card">
          <div className="data-table-wrap">
            <table className="data-table responsive-table">
              <thead>
                <tr>
                  <th>Room</th>
                  <th>Stay Window</th>
                  {data.me.role !== 'guest' ? <th>Guest</th> : null}
                  <th>Nights</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Logged</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((b) => (
                  <tr key={b.id}>
                    <td data-label="Room">
                      <div style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 500 }}>
                        {b.roomNumber}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--mute)', textTransform: 'capitalize' }}>
                        {b.roomType}
                      </div>
                    </td>
                    <td data-label="Stay Window">
                      <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
                        {b.check_in} → {b.check_out}
                      </div>
                    </td>
                    {data.me.role !== 'guest' ? (
                      <td data-label="Guest">
                        {b.guestName ? (
                          <>
                            <div style={{ fontWeight: 600 }}>{b.guestName}</div>
                            <div style={{ fontSize: 12, color: 'var(--mute)' }}>{b.guestEmail}</div>
                          </>
                        ) : (
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--mute)' }}>
                            {b.guest_id ? `${String(b.guest_id).slice(0, 14)}…` : '—'}
                          </span>
                        )}
                      </td>
                    ) : null}
                    <td data-label="Nights">
                      {b.nights} {b.nights === 1 ? 'night' : 'nights'}
                    </td>
                    <td data-label="Total" style={{ fontFamily: 'var(--font-serif)', fontSize: 18 }}>
                      {b.total !== null ? `$${b.total}` : '—'}
                    </td>
                    <td data-label="Status">
                      <span className="pill pill-sage">{b.status}</span>
                    </td>
                    <td data-label="Logged" style={{ fontFamily: 'var(--font-mono)', fontSize: 11.5, color: 'var(--mute)' }}>
                      {formatDateTime(b.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No bookings found"
          message={
            bookings.length
              ? 'Clear the search filter to view all stays.'
              : 'Select any available room in the Property view to create your first reservation.'
          }
        />
      )}
    </div>
  );
}
