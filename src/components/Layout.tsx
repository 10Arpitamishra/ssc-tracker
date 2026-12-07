import { useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useData, useSyncStatus } from '../store/store';
import { Icon } from './icons';
import { LogModal } from './LogModal';
import { TimerDock, TimerModal } from './TimerModal';
import { Modal } from './ui';
import { useUI } from './UIContext';

export const NAV = [
  { to: '/', label: 'Dashboard', icon: 'home' },
  { to: '/targets', label: 'Daily Targets', icon: 'target' },
  { to: '/planner', label: 'Study Planner', icon: 'planner' },
  { to: '/syllabus', label: 'Complete Syllabus', icon: 'book' },
  { to: '/questions', label: 'Question Tracker', icon: 'questions' },
  { to: '/vocabulary', label: 'Vocabulary', icon: 'vocab' },
  { to: '/static-gk', label: 'Static GK', icon: 'globe' },
  { to: '/mocks', label: 'Mock Tests', icon: 'mock' },
  { to: '/revision', label: 'Revision', icon: 'revision' },
  { to: '/notes', label: 'Notes', icon: 'notes' },
  { to: '/analytics', label: 'Analytics', icon: 'chart' },
  { to: '/calendar', label: 'Calendar', icon: 'calendar' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

function StorageNote() {
  const s = useSyncStatus();
  const local = s.local === 'indexeddb' ? 'Saved on this device' : s.local === 'localstorage' ? 'Saved in browser storage' : 'Not saved — storage unavailable';
  const cloud = s.cloud === 'off' ? '' : s.cloud === 'synced' ? ' · Cloud synced' : s.cloud === 'syncing' ? ' · Syncing…' : s.cloud === 'error' ? ' · Cloud sync error' : ' · Cloud: signed out';
  return <span>{local}{cloud}{s.saveError ? ' · Save failed' : ''}</span>;
}

export function Layout({ children }: { children: ReactNode }) {
  const ui = useUI();
  const data = useData();
  const loc = useLocation();
  const nav = useNavigate();
  const [more, setMore] = useState(false);
  const pendingCount = data.pending.filter((p) => p.status === 'pending').length;
  const dueCount = data.revisions.filter((r) => r.status === 'pending' && r.dueDate <= ui.today).length;
  const current = NAV.find((n) => (n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to)));
  const badge = (to: string) => (to === '/planner' && pendingCount ? pendingCount : to === '/revision' && dueCount ? dueCount : null);

  return (
    <div className="app">
      <aside className="sidebar" aria-label="Main navigation">
        <div className="brand">
          <div className="brand-mark"><Icon name="check" size={18} stroke={2.6} /></div>
          <div><div className="brand-name">SSC CGL Tier I</div><div className="brand-sub">Preparation tracker</div></div>
        </div>
        <nav className="stack tight" style={{ gap: 2 }}>
          {NAV.map((n, i) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Icon name={n.icon} />
              {n.label}
              <span className="nav-num">{badge(n.to) ? <span className="badge amber">{badge(n.to)}</span> : i + 1}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot"><StorageNote /></div>
      </aside>

      <header className="topbar">
        <span className="topbar-title">{current?.label ?? 'SSC CGL Tracker'}</span>
        <span className="tiny muted"><StorageNote /></span>
      </header>

      <main className="main">{children}</main>

      <nav className="bottom-nav" aria-label="Main navigation">
        <NavLink to="/" end className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="home" />Home</NavLink>
        <NavLink to="/targets" className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="target" />Targets</NavLink>
        <button className={`bn-item bn-timer ${data.activeTimer ? 'running' : ''}`} onClick={() => ui.openTimer()} aria-label="Study timer">
          <span className="bn-fab"><Icon name="timer" /></span>Timer
        </button>
        <NavLink to="/syllabus" className={({ isActive }) => `bn-item ${isActive ? 'active' : ''}`}><Icon name="book" />Syllabus</NavLink>
        <button className={`bn-item ${more ? 'active' : ''}`} onClick={() => setMore(true)} aria-label="More pages"><Icon name="more" />More</button>
      </nav>

      <Modal open={more} onClose={() => setMore(false)} title="All sections">
        <div className="grid g2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
          {NAV.map((n) => (
            <button key={n.to} className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => { setMore(false); nav(n.to); }}>
              <Icon name={n.icon} /> <span className="truncate">{n.label}</span>
              {badge(n.to) && <span className="badge amber" style={{ marginLeft: 'auto' }}>{badge(n.to)}</span>}
            </button>
          ))}
        </div>
      </Modal>

      <TimerDock />
      <TimerModal />
      <LogModal />
    </div>
  );
}
