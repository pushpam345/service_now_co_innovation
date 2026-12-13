import { useState } from 'react';
import {
  Activity, BarChart3, Building2, ClipboardList, LayoutDashboard,
  LogOut, Menu, Users, X,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import BrandMark from '../common/BrandMark';
import { USE_MOCK_API } from '../../services/config';
import { useAuth } from '../../context/AuthContext';
import { initials } from '../../utils/format';
import { normalizeRole } from '../../utils/roles';

const staffLinks = [
  { to: '/staff/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/staff/tickets', label: 'Ticket queue', icon: ClipboardList },
];

const adminLinks = [
  { to: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/tickets', label: 'All requests', icon: ClipboardList },
  { to: '/admin/users', label: 'Users and staff', icon: Users },
  { to: '/admin/departments', label: 'Departments', icon: Building2 },
];

const pageTitles = {
  '/staff/dashboard': 'Staff overview',
  '/staff/tickets': 'Ticket queue',
  '/admin/dashboard': 'Operations overview',
  '/admin/analytics': 'Service analytics',
  '/admin/tickets': 'All requests',
  '/admin/users': 'Users and staff',
  '/admin/departments': 'Departments',
};

function Navigation({ links, role, user, signOut, onNavigate }) {
  const navigate = useNavigate();
  const handleSignOut = () => {
    signOut();
    navigate(role === 'ADMIN' ? '/admin/login' : '/staff/login', { replace: true });
  };

  return (
    <>
      <div className="ops-sidebar__brand"><BrandMark /></div>
      <div className="ops-sidebar__workspace">
        <span className="ops-workspace-mark">{role === 'ADMIN' ? 'A' : 'S'}</span>
        <span><strong>{role === 'ADMIN' ? 'Operations' : user?.department || 'Support team'}</strong><small>{role === 'ADMIN' ? 'Administrator workspace' : 'Staff workspace'}</small></span>
      </div>
      <p className="ops-nav-label">WORKSPACE</p>
      <nav className="ops-nav" aria-label={`${role === 'ADMIN' ? 'Administrator' : 'Staff'} navigation`}>
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end onClick={onNavigate} className={({ isActive }) => `ops-nav__link ${isActive ? 'is-active' : ''}`}>
            <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="ops-sidebar__bottom">
        <div className="ops-sidebar__footnote"><Activity size={15} /><span>Student support, connected.</span></div>
        <div className="ops-sidebar__user">
          <span className="ops-avatar">{initials(user?.name)}</span>
          <span className="ops-sidebar__identity"><strong>{user?.name || 'Team member'}</strong><small>{role === 'ADMIN' ? 'Administrator' : user?.staffTitle || 'Staff member'}</small></span>
          <button type="button" className="ops-signout" onClick={handleSignOut} aria-label="Sign out" title="Sign out"><LogOut size={17} /></button>
        </div>
      </div>
    </>
  );
}

export default function StaffAdminShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, signOut } = useAuth();
  const location = useLocation();
  const role = normalizeRole(user?.role);
  const links = role === 'ADMIN' ? adminLinks : staffLinks;
  const prefix = role === 'ADMIN' ? '/admin' : '/staff';
  const title = location.pathname.startsWith(`${prefix}/tickets/`)
    ? 'Request details'
    : pageTitles[location.pathname] || 'Support workspace';

  return (
    <div className="ops-shell">
      {mobileOpen && <button className="ops-scrim" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation" />}
      <aside className={`ops-sidebar ${mobileOpen ? 'ops-sidebar--open' : ''}`}>
        <button className="ops-mobile-close" type="button" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X size={20} /></button>
        <Navigation links={links} role={role} user={user} signOut={signOut} onNavigate={() => setMobileOpen(false)} />
      </aside>
      <main className="ops-main">
        <header className="ops-topbar">
          <div className="ops-topbar__left">
            <button type="button" className="ops-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19} /></button>
            <div><p className="ops-topbar__eyebrow">CAMPUSFLOW <span>/</span> {role === 'ADMIN' ? 'ADMINISTRATION' : 'STAFF PORTAL'}</p><p className="ops-topbar__title">{title}</p></div>
          </div>
          <div className="ops-topbar__identity"><span className={`ops-role-pill ops-role-pill--${role.toLowerCase()}`}>{role === 'ADMIN' ? 'Administrator' : 'Staff'}</span><span className="ops-topbar__name">{user?.name}</span><span className="ops-avatar ops-avatar--top">{initials(user?.name)}</span></div>
        </header>
        <div className="ops-content" key={location.pathname}><Outlet /></div>
        <footer className="ops-footer"><span>CampusFlow</span><span>{role === 'ADMIN' ? 'Support operations workspace' : 'Staff support workspace'}</span><span>{USE_MOCK_API ? 'Prototype mode · Role-restricted access' : 'System operational · Role-restricted access'}</span></footer>
      </main>
    </div>
  );
}
