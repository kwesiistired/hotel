import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, LayoutGrid, List, Search, UserCheck, X } from 'lucide-react';
import { EmptyState, useToast } from '../components/Primitives';
import {
  addDaysISO,
  floorOf,
  greetingForHour,
  statusLabel,
  statusPillClass,
} from '../utils/format';

export function RoomsView({ data, act }) {
  const { notify } = useToast();

  const rooms = data.rooms || [];
  const users = data.users || [];
  const role = data.me.role;
  const isStaff = role !== 'guest';
  const canBook = role === 'guest' || Boolean(data.bookings);

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState(() => rooms[0]?.id || null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const selectRoom = (roomId) => {
    setSelectedRoomId(roomId);
    setMobileSheetOpen(true);
  };

  // Booking Inspector state
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = addDaysISO(today, 1);
  const [checkIn, setCheckIn] = useState(today);
  const [nights, setNights] = useState(2);
  const [guestSearch, setGuestSearch] = useState('');
  const [selectedGuestId, setSelectedGuestId] = useState('');
  const [manualGuestId, setManualGuestId] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);

  const total = rooms.length;
  const countBy = (s) => rooms.filter((r) => r.status === s).length;
  const availableCount = countBy('available');
  const occupiedCount = countBy('occupied');
  const cleaningCount = countBy('cleaning');
  const occupancy = total ? Math.round((occupiedCount * 100) / total) : 0;
  const avgRate = total
    ? Math.round(rooms.reduce((sum, r) => sum + Number(r.price || 0), 0) / total)
    : 0;

  const types = useMemo(
    () => ['all', ...Array.from(new Set(rooms.map((r) => r.type).filter(Boolean)))],
    [rooms]
  );

  const filteredRooms = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rooms.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (typeFilter !== 'all' && r.type !== typeFilter) return false;
      if (q) {
        return (
          String(r.number || '').toLowerCase().includes(q) ||
          String(r.type || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query, rooms, statusFilter, typeFilter]);

  const floors = useMemo(() => {
    const map = {};
    filteredRooms.forEach((r) => {
      const f = floorOf(r.number);
      map[f] = map[f] || [];
      map[f].push(r);
    });
    return map;
  }, [filteredRooms]);

  const floorKeys = Object.keys(floors).sort((a, b) => Number(a) - Number(b));

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) || filteredRooms[0] || null;

  const hasDirectory = Array.isArray(data.users) && users.length > 0;
  const sortedGuests = useMemo(() => {
    if (!hasDirectory) return [];
    const q = guestSearch.trim().toLowerCase();
    return [...users]
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.full_name || '').toLowerCase().includes(q) ||
          String(u.email || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ag = a.roles?.name === 'guest' ? 0 : 1;
        const bg = b.roles?.name === 'guest' ? 0 : 1;
        if (ag !== bg) return ag - bg;
        return String(a.full_name || '').localeCompare(String(b.full_name || ''));
      });
  }, [guestSearch, hasDirectory, users]);

  useEffect(() => {
    if (hasDirectory && !selectedGuestId) {
      const firstGuest = users.find((u) => u.roles?.name === 'guest') || users[0];
      if (firstGuest) setSelectedGuestId(firstGuest.id);
    }
  }, [hasDirectory, selectedGuestId, users]);

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(checkIn);
  const checkOut = validDate ? addDaysISO(checkIn, nights) : addDaysISO(today, nights);
  const resolvedGuestId = isStaff
    ? hasDirectory
      ? selectedGuestId
      : manualGuestId.trim()
    : undefined;

  const handleReserve = async (e) => {
    e.preventDefault();
    if (!selectedRoom || selectedRoom.status !== 'available' || !canBook || !validDate) return;
    if (isStaff && !resolvedGuestId) {
      notify('Please select or enter a guest account.', 'err');
      return;
    }

    setBookingBusy(true);
    const ok = await act('book', {
      room_id: selectedRoom.id,
      check_in: checkIn,
      check_out: checkOut,
      ...(resolvedGuestId ? { guest_id: resolvedGuestId } : {}),
    });
    setBookingBusy(false);

    if (ok) {
      notify(`Reserved Room ${selectedRoom.number} for ${nights} ${nights === 1 ? 'night' : 'nights'}.`);
    }
  };

  return (
    <div>
      {/* Editorial Intro */}
      <div className="page-intro">
        <div>
          <p className="eyebrow">Live Property Inventory</p>
          <h1 className="display-title">
            {greetingForHour()}, <em style={{ fontStyle: 'italic' }}>{data.me.name?.split(' ')[0] || 'team'}</em>.
          </h1>
          <p className="display-subtitle">
            Monitor floor availability, compare nightly suite rates, and assign stays directly from the inspector panel.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              display: 'inline-flex',
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border)',
              borderRadius: 999,
              padding: 3,
            }}
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`nav-pill ${viewMode === 'grid' ? 'active' : ''}`}
              style={{ padding: '6px 12px' }}
            >
              <LayoutGrid size={14} />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`nav-pill ${viewMode === 'table' ? 'active' : ''}`}
              style={{ padding: '6px 12px' }}
            >
              <List size={14} />
              <span>Ledger</span>
            </button>
          </div>
        </div>
      </div>

      {/* Horizontal Rule-Divided Vitals Strip */}
      <div className="vitals-strip">
        <div className="vital-cell">
          <span className="vital-label">Occupancy</span>
          <span className="vital-value" style={{ color: 'var(--accent)' }}>
            {occupancy}%
          </span>
          <span className="vital-note">
            {occupiedCount} of {total} occupied
          </span>
        </div>
        <div className="vital-cell">
          <span className="vital-label">Ready to Sell</span>
          <span className="vital-value" style={{ color: 'var(--sage)' }}>
            {availableCount}
          </span>
          <span className="vital-note">Available for immediate arrival</span>
        </div>
        <div className="vital-cell">
          <span className="vital-label">In Service</span>
          <span className="vital-value" style={{ color: 'var(--amber)' }}>
            {cleaningCount}
          </span>
          <span className="vital-note">Housekeeping turnaround</span>
        </div>
        <div className="vital-cell">
          <span className="vital-label">Average Rate</span>
          <span className="vital-value">${avgRate}</span>
          <span className="vital-note">Per night across {total} rooms</span>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="master-detail">
        {/* Left: Inventory */}
        <div>
          {/* Filter Ribbon */}
          <div
            className="card"
            style={{
              padding: '14px 16px',
              marginBottom: 18,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div className="chip-group">
              {[
                ['all', `All (${total})`],
                ['available', `Available (${availableCount})`],
                ['occupied', `Occupied (${occupiedCount})`],
                ['cleaning', `In Service (${cleaningCount})`],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`chip ${statusFilter === key ? 'active' : ''}`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="input-box" style={{ minWidth: 200, flex: '0 1 240px' }}>
              <Search size={14} color="var(--mute)" style={{ marginRight: 8, flexShrink: 0 }} />
              <input
                className="input-el"
                style={{ padding: '7px 0', fontSize: 13 }}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search room # or type…"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  style={{ background: 'none', border: 'none', color: 'var(--mute)', cursor: 'pointer', padding: 2 }}
                  aria-label="Clear room search"
                >
                  <X size={14} />
                </button>
              ) : null}
            </div>

            <div className="chip-group" style={{ width: '100%', paddingTop: 4, borderTop: '1px solid var(--border)' }}>
              {types.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`chip ${typeFilter === t ? 'active' : ''}`}
                  style={{ padding: '4px 11px', fontSize: 12 }}
                >
                  {t === 'all' ? 'All types' : t}
                </button>
              ))}
            </div>
          </div>

          {/* Room Display */}
          {filteredRooms.length === 0 ? (
            <EmptyState
              title="No matching rooms"
              message="Try clearing a status, room type, or search filter to inspect inventory."
            />
          ) : viewMode === 'table' ? (
            <div className="card">
              <div className="data-table-wrap">
                <table className="data-table responsive-table">
                  <thead>
                    <tr>
                      <th>Room</th>
                      <th>Floor</th>
                      <th>Category</th>
                      <th>Rate / Night</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRooms.map((room) => {
                      const isSelected = selectedRoom?.id === room.id;
                      return (
                        <tr
                          key={room.id}
                          onClick={() => selectRoom(room.id)}
                          style={{
                            cursor: 'pointer',
                            background: isSelected ? 'var(--accent-soft)' : undefined,
                          }}
                        >
                          <td data-label="Room" style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 500 }}>
                            {room.number}
                          </td>
                          <td data-label="Floor" style={{ color: 'var(--mute)' }}>
                            {floorOf(room.number) ? `Floor ${floorOf(room.number)}` : 'Ground'}
                          </td>
                          <td data-label="Category" style={{ textTransform: 'capitalize', fontWeight: 500 }}>{room.type}</td>
                          <td data-label="Rate / Night" style={{ fontFamily: 'var(--font-mono)' }}>${room.price}</td>
                          <td data-label="Status">
                            <span className={`pill ${statusPillClass(room.status)}`}>
                              <span
                                className="pill-dot"
                                style={{ background: 'currentColor' }}
                              />
                              {statusLabel(room.status)}
                            </span>
                          </td>
                          <td data-no-label="true" style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${isSelected ? 'btn-accent' : 'btn-ghost'}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                selectRoom(room.id);
                              }}
                            >
                              {isSelected ? 'Inspect' : 'Select'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 22 }}>
              {floorKeys.map((floor) => (
                <section key={floor}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      marginBottom: 12,
                    }}
                  >
                    <h2
                      style={{
                        fontFamily: 'var(--font-serif)',
                        fontSize: 20,
                        fontWeight: 500,
                        margin: 0,
                      }}
                    >
                      {floor === '0' ? 'Ground Floor' : `Floor ${floor}`}
                    </h2>
                    <div style={{ flex: 1, height: 1, background: 'var(--border)' }} />
                    <span
                      style={{
                        fontFamily: 'var(--font-mono)',
                        fontSize: 11,
                        color: 'var(--mute)',
                      }}
                    >
                      {floors[floor].length} {floors[floor].length === 1 ? 'room' : 'rooms'}
                    </span>
                  </div>

                  <div className="room-grid">
                    {[...floors[floor]]
                      .sort((a, b) =>
                        String(a.number).localeCompare(String(b.number), undefined, { numeric: true })
                      )
                      .map((room) => {
                        const isSelected = selectedRoom?.id === room.id;
                        return (
                          <button
                            key={room.id}
                            type="button"
                            onClick={() => selectRoom(room.id)}
                            className={`room-tile ${isSelected ? 'selected' : ''}`}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                marginBottom: 10,
                              }}
                            >
                              <span
                                style={{
                                  fontFamily: 'var(--font-serif)',
                                  fontSize: 30,
                                  fontWeight: 500,
                                  lineHeight: 1,
                                }}
                              >
                                {room.number}
                              </span>
                              <span className={`pill ${statusPillClass(room.status)}`}>
                                {statusLabel(room.status)}
                              </span>
                            </div>

                            <div
                              style={{
                                fontSize: 13.5,
                                fontWeight: 600,
                                textTransform: 'capitalize',
                                color: 'var(--ink-soft)',
                              }}
                            >
                              {room.type}
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'baseline',
                                marginTop: 14,
                                paddingTop: 10,
                                borderTop: '1px solid var(--border)',
                              }}
                            >
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13.5, fontWeight: 600 }}>
                                ${room.price}
                                <span style={{ color: 'var(--mute)', fontWeight: 400, fontSize: 11 }}>
                                  /night
                                </span>
                              </span>
                              <span style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 600 }}>
                                {isSelected ? 'Inspecting' : 'Details →'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Right: Sticky Reservation Inspector (Bottom sheet on mobile/tablet) */}
        {mobileSheetOpen ? (
          <div
            className="mobile-sheet-backdrop"
            onClick={() => setMobileSheetOpen(false)}
            aria-hidden="true"
          />
        ) : null}
        <aside className={`inspector-sticky room-inspector-sheet ${mobileSheetOpen ? '' : 'closed'}`}>
          {selectedRoom ? (
            <div className="card card-pad">
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 14,
                  gap: 8,
                }}
              >
                <span className="eyebrow" style={{ margin: 0 }}>
                  Room Dossier · {floorOf(selectedRoom.number) ? `Floor ${floorOf(selectedRoom.number)}` : 'Ground'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className={`pill ${statusPillClass(selectedRoom.status)}`}>
                    {statusLabel(selectedRoom.status)}
                  </span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm mobile-close-btn"
                    onClick={() => setMobileSheetOpen(false)}
                    aria-label="Close room dossier"
                    style={{ padding: '4px 8px', minHeight: 30 }}
                  >
                    <X size={15} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 6 }}>
                <div style={{ fontFamily: 'var(--font-serif)', fontSize: 48, fontWeight: 500, lineHeight: 1 }}>
                  {selectedRoom.number}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ fontFamily: 'var(--font-serif)', fontSize: 26, color: 'var(--accent)' }}>
                    ${selectedRoom.price}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--mute)', marginLeft: 4 }}>/ night</span>
                </div>
              </div>
              <div
                style={{
                  fontSize: 14,
                  color: 'var(--mute)',
                  textTransform: 'capitalize',
                  paddingBottom: 18,
                  marginBottom: 18,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                {selectedRoom.type} accommodation · Private house inventory
              </div>

              {selectedRoom.status === 'available' && canBook ? (
                <form onSubmit={handleReserve}>
                  <div className="field">
                    <div className="field-top">
                      <span className="field-label">Check-In Date</span>
                      <div style={{ display: 'flex', gap: 6 }}>
                        {[
                          ['Today', today],
                          ['Tomorrow', tomorrow],
                        ].map(([label, iso]) => (
                          <button
                            key={label}
                            type="button"
                            onClick={() => setCheckIn(iso)}
                            className={`chip ${checkIn === iso ? 'active' : ''}`}
                            style={{ padding: '2px 9px', fontSize: 11 }}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="input-box">
                      <Calendar size={14} color="var(--mute)" style={{ marginRight: 8 }} />
                      <input
                        type="date"
                        className="input-el"
                        value={checkIn}
                        onChange={(e) => setCheckIn(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="field">
                    <div className="field-top">
                      <span className="field-label">Length of Stay</span>
                      <span className="field-hint" style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
                        {checkIn} → {checkOut}
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: 'var(--bg)',
                        border: '1px solid var(--border-strong)',
                        borderRadius: 'var(--radius-md)',
                        padding: 6,
                      }}
                    >
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setNights((n) => Math.max(1, n - 1))}
                      >
                        −
                      </button>
                      <span style={{ fontWeight: 700, fontSize: 14 }}>
                        {nights} {nights === 1 ? 'night' : 'nights'}
                      </span>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setNights((n) => Math.min(30, n + 1))}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {isStaff ? (
                    <div className="field">
                      <div className="field-top">
                        <span className="field-label">Assign Guest</span>
                        <UserCheck size={13} color="var(--mute)" />
                      </div>
                      {hasDirectory ? (
                        <>
                          <div className="input-box" style={{ marginBottom: 8 }}>
                            <Search size={13} color="var(--mute)" style={{ marginRight: 8 }} />
                            <input
                              className="input-el"
                              style={{ padding: '8px 0', fontSize: 13 }}
                              value={guestSearch}
                              onChange={(e) => setGuestSearch(e.target.value)}
                              placeholder="Filter guests by name or email…"
                            />
                          </div>
                          <select
                            className="input-box"
                            value={selectedGuestId}
                            onChange={(e) => setSelectedGuestId(e.target.value)}
                            style={{
                              width: '100%',
                              padding: '10px 12px',
                              color: 'var(--ink)',
                              fontSize: 13,
                            }}
                          >
                            {sortedGuests.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.full_name} ({u.roles?.name}) — {u.email}
                              </option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <>
                          <div className="input-box">
                            <input
                              className="input-el"
                              style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}
                              value={manualGuestId}
                              onChange={(e) => setManualGuestId(e.target.value)}
                              placeholder="Guest UUID (e.g. 550e8400-e29b-…)"
                            />
                          </div>
                          <span style={{ fontSize: 11.5, color: 'var(--mute)' }}>
                            Your role does not list the full user directory; enter the guest UUID.
                          </span>
                        </>
                      )}
                    </div>
                  ) : null}

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'baseline',
                      padding: '14px 0',
                      margin: '10px 0 14px',
                      borderTop: '1px solid var(--border)',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>Estimated Stay Total</div>
                      <div style={{ fontSize: 11.5, color: 'var(--mute)' }}>
                        ${selectedRoom.price} × {nights} {nights === 1 ? 'night' : 'nights'}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 500 }}>
                      ${Number(selectedRoom.price) * nights}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={bookingBusy || !validDate}
                    className="btn btn-accent btn-full"
                  >
                    <CheckCircle2 size={16} />
                    <span>{bookingBusy ? 'Confirming…' : `Reserve Room ${selectedRoom.number}`}</span>
                  </button>
                </form>
              ) : (
                <div
                  style={{
                    background: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: 13.5, marginBottom: 4 }}>
                    {selectedRoom.status === 'available'
                      ? 'Booking permission required'
                      : 'Room currently unavailable'}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--mute)', lineHeight: 1.5 }}>
                    {selectedRoom.status === 'available'
                      ? 'Only guest accounts or staff with booking permissions can create reservations.'
                      : `Room ${selectedRoom.number} is marked "${statusLabel(selectedRoom.status)}" and cannot accept new arrivals right now.`}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              title="Select a room"
              message="Click any room tile or ledger row to open its reservation dossier."
            />
          )}
        </aside>
      </div>
    </div>
  );
}
