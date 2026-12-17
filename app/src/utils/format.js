export const ROLES = ['admin', 'auditor', 'manager', 'receptionist', 'housekeeping', 'guest'];
export const STAFF_ROLES = ROLES.filter((r) => r !== 'guest');

export function floorOf(number) {
  const parsed = parseInt(number, 10);
  return Number.isNaN(parsed) ? 0 : Math.floor(parsed / 100);
}

export function initials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((part) => part[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?'
  );
}

export function formatDateTime(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 16).replace('T', ' · ');
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function greetingForHour(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function addDaysISO(baseISO, days) {
  const base = baseISO ? new Date(`${baseISO}T00:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) return new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
  return new Date(base.getTime() + days * 864e5).toISOString().slice(0, 10);
}

export function diffNights(checkIn, checkOut) {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 864e5));
}

export function statusPillClass(status) {
  if (status === 'available') return 'pill-sage';
  if (status === 'occupied') return 'pill-accent';
  if (status === 'cleaning') return 'pill-amber';
  return 'pill-neutral';
}

export function statusLabel(status) {
  if (status === 'available') return 'Available';
  if (status === 'occupied') return 'Occupied';
  if (status === 'cleaning') return 'In Service';
  return status || 'Unknown';
}

export function rolePillClass(role) {
  if (role === 'admin') return 'pill-accent';
  if (role === 'auditor') return 'pill-slate';
  if (role === 'manager') return 'pill-sage';
  if (role === 'receptionist' || role === 'housekeeping') return 'pill-amber';
  return 'pill-neutral';
}
