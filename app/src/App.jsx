import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BedDouble,
  CalendarCheck,
  History,
  LogOut,
  RefreshCw,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { apiCall, getSessionToken, setSessionToken, setUnauthorizedHandler } from './api/client';
import {
  ConfirmProvider,
  EmptyState,
  ThemeButton,
  ThemeProvider,
  ToastProvider,
  useToast,
} from './components/Primitives';
import { initials, rolePillClass } from './utils/format';
import { AuditView } from './views/AuditView';
import { AuthView } from './views/AuthView';
import { BookingsView } from './views/BookingsView';
import { PeopleView } from './views/PeopleView';
import { RestoreView } from './views/RestoreView';
import { RoomsView } from './views/RoomsView';
import { SecurityView } from './views/SecurityView';
import { TasksView } from './views/TasksView';

function Workspace({ onLogout }) {
  const { notify } = useToast();
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState('rooms');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      const overview = await apiCall('overview');
      setData(overview);
      return true;
    } catch (err) {
      setLoadError(err.message || 'Unable to load workspace.');
      notify(err.message || 'Unable to load workspace.', 'err');
      return false;
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const act = useCallback(
    async (action, payload) => {
      try {
        await apiCall(action, payload);
        await load();
        return true;
      } catch (err) {
        notify(err.message || 'Request failed.', 'err');
        return false;
      }
    },
    [load, notify]
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!data) {
    if (loadError) {
      return (
        <div
          className="editorial-canvas"
          style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}
        >
          <div style={{ maxWidth: 440, width: '100%', display: 'grid', gap: 16 }}>
            <EmptyState title="Unable to load Maison H" message={loadError} />
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={load}>
                Retry
              </button>
              <button type="button" className="btn btn-ghost" onClick={onLogout}>
                Sign out
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        className="editorial-canvas"
        style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}
      >
        <div style={{ textAlign: 'center' }}>
          <div
            className="brand-monogram"
            style={{ width: 48, height: 48, fontSize: 24, margin: '0 auto 14px' }}
          >
            H
          </div>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 22 }}>Preparing property ledger…</div>
        </div>
      </div>
    );
  }

  const role = data.me.role;
  const navItems = [
    { key: 'rooms', label: 'Property', icon: BedDouble },
    data.bookings && {
      key: 'bookings',
      label: role === 'guest' ? 'My Stays' : 'Bookings',
      icon: CalendarCheck,
    },
    data.tasks && { key: 'tasks', label: 'Housekeeping', icon: Sparkles },
    data.users && { key: 'people', label: 'People', icon: Users },
    data.snapshots && { key: 'restore', label: 'Restore', icon: History },
    data.audit && { key: 'audit', label: 'Activity', icon: Activity },
    { key: 'security', label: 'Security', icon: Shield },
  ].filter(Boolean);

  const activeItem = navItems.find((item) => item.key === tab) || navItems[0];

  const views = {
    rooms: <RoomsView data={data} act={act} />,
    bookings: data.bookings && <BookingsView data={data} />,
    tasks: data.tasks && <TasksView data={data} act={act} />,
    people: data.users && <PeopleView data={data} act={act} />,
    restore: data.snapshots && <RestoreView data={data} act={act} />,
    audit: data.audit && <AuditView data={data} />,
    security: <SecurityView data={data} load={load} />,
  };

  return (
    <div className="editorial-canvas" style={{ minHeight: '100vh' }}>
      <header className="topbar">
        <div className="topbar-inner">
          <button type="button" className="brand-btn" onClick={() => setTab('rooms')}>
            <div className="brand-monogram">H</div>
            <div>
              <div className="brand-title">Maison H</div>
              <div className="brand-sub">Hotel MS</div>
            </div>
          </button>

          <nav className="nav-pills desktop-nav" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeItem.key === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={`nav-pill ${isActive ? 'active' : ''}`}
                >
                  <Icon size={14} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRefresh}
              disabled={refreshing}
              aria-label="Refresh live data"
              title="Refresh live data"
            >
              <RefreshCw size={14} />
              <span className="topbar-action-label">{refreshing ? 'Syncing…' : 'Refresh'}</span>
            </button>

            <ThemeButton />

            <div className="user-chip">
              <div className="avatar-circle">{initials(data.me.name)}</div>
              <span style={{ fontSize: 12.5, fontWeight: 600 }}>{data.me.name}</span>
              <span className={`pill ${rolePillClass(role)}`} style={{ padding: '2px 8px', fontSize: 10.5 }}>
                {role}
              </span>
            </div>

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onLogout}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={14} />
              <span className="topbar-action-label">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="workspace-main">{views[activeItem.key]}</main>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeItem.key === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                setTab(item.key);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`mobile-nav-btn ${isActive ? 'active' : ''}`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  const [authenticated, setAuthenticated] = useState(() => Boolean(getSessionToken()));

  const logout = useCallback(() => {
    setSessionToken(null);
    setAuthenticated(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuthenticated(false));
    return () => setUnauthorizedHandler(null);
  }, []);

  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          {authenticated ? (
            <Workspace onLogout={logout} />
          ) : (
            <AuthView onLogin={() => setAuthenticated(true)} />
          )}
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
