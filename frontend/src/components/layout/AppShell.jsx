
import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { motion } from 'motion/react';
import {
  Activity, Bell, ChevronRight, CircleHelp, ClipboardList, LayoutDashboard,
  LogOut, Menu, Plus, UserRound, X,
} from 'lucide-react';
import BrandMark from '../common/BrandMark';
import CompanionWidget from '../common/CompanionWidget';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { USE_MOCK_API } from '../../services/config';
import { initials } from '../../utils/format';

const primaryLinks = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/submit', label: 'Tell us what happened', icon: Plus, accent: true },
  { to: '/app/tickets', label: 'My requests', icon: ClipboardList },
  { to: '/app/notifications', label: 'Updates', icon: Bell, badge: true },
];

const accountLinks = [
  { to: '/app/profile', label: 'My profile', icon: UserRound },
];

const navItemVariants = {
  hidden: { opacity: 0, x: -12 },
  visible: (index) => ({
    opacity: 1,
    x: 0,
    transition: {
      delay: index * 0.06,
      duration: 0.35,
      ease: 'easeOut',
    },
  }),
};

function SidebarContent({ onNavigate }) {
  const { user, signOut } = useAuth();
  const { unreadCount } = useAppData();
  const navigate = useNavigate();

  const handleSignOut = () => {
    signOut();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <motion.div
        className="sidebar__brand"
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <BrandMark />
      </motion.div>

      <motion.div
        className="sidebar__campus"
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
      >
        <span className="campus-mark">R</span>
        <span>
          <strong>Student services</strong>
          <small>Campus support desk</small>
        </span>
        <ChevronRight size={15} className="campus-chevron" />
      </motion.div>

      <nav className="sidebar-nav" aria-label="Student navigation">
        <p className="sidebar-label">YOUR SPACE</p>

        {primaryLinks.map(({ to, label, icon: Icon, accent, badge }, index) => (
          <motion.div
            key={to}
            custom={index}
            variants={navItemVariants}
            initial="hidden"
            animate="visible"
            whileHover={{ x: 5 }}
            transition={{ type: 'spring', stiffness: 350, damping: 22 }}
          >
            <NavLink
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'is-active' : ''} ${accent ? 'sidebar-link--accent' : ''}`
              }
            >
              <motion.span whileHover={{ rotate: 8, scale: 1.12 }}>
                <Icon size={18} strokeWidth={1.8} />
              </motion.span>

              <span>{label}</span>

              {badge && unreadCount > 0 && (
                <motion.span
                  className="nav-count"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 18 }}
                >
                  {unreadCount}
                </motion.span>
              )}
            </NavLink>
          </motion.div>
        ))}

        <p className="sidebar-label sidebar-label--spaced">ACCOUNT</p>

        {accountLinks.map(({ to, label, icon: Icon }, index) => (
          <motion.div
            key={to}
            custom={index + primaryLinks.length}
            variants={navItemVariants}
            initial="hidden"
            animate="visible"
            whileHover={{ x: 5 }}
            transition={{ type: 'spring', stiffness: 350, damping: 22 }}
          >
            <NavLink
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'is-active' : ''}`
              }
            >
              <motion.span whileHover={{ rotate: 8, scale: 1.12 }}>
                <Icon size={18} strokeWidth={1.8} />
              </motion.span>
              <span>{label}</span>
            </NavLink>
          </motion.div>
        ))}
      </nav>

      <div className="sidebar__bottom">
        <div className="sidebar-help">
          <span className="sidebar-help__icon">
            <CircleHelp size={17} />
          </span>
          <div>
            <strong>Not sure where to start?</strong>
            <span>Just tell us in your own words.</span>
          </div>
        </div>

        <div className="sidebar-user">
          <div className="avatar avatar--sidebar">{initials(user?.name)}</div>

          <div className="sidebar-user__details">
            <strong>{user?.name || 'Student'}</strong>
            <span>{user?.studentId || 'Student account'}</span>
          </div>

          <button
            className="icon-button icon-button--sidebar"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </>
  );
}

export default function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();
  const { unreadCount } = useAppData();
  const navigate = useNavigate();

  const pageTitles = {
    '/app/dashboard': 'Your overview',
    '/app/submit': 'New support request',
    '/app/analysis': 'Review your concern',
    '/app/tickets': 'Your requests',
    '/app/notifications': 'Your updates',
    '/app/profile': 'Your profile',
  };

  const title = location.pathname.startsWith('/app/tickets/')
    ? 'Request details'
    : pageTitles[location.pathname] || 'Student support';

  return (
    <div className="app-shell">
      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`}>
        <button
          className="mobile-close"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X size={20} />
        </button>

        <SidebarContent onNavigate={() => setMobileOpen(false)} />
      </aside>

      <main className="app-main">
        <header className="topbar">
          <div className="topbar__left">
            <button
              className="mobile-menu icon-button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>

            <div>
              <p className="topbar-kicker">
                CAMPUSFLOW <span> / </span> STUDENT PORTAL
              </p>
              <p className="topbar-title">{title}</p>
            </div>
          </div>

          <div className="topbar__right">
            <span className={`demo-indicator ${USE_MOCK_API ? '' : 'demo-indicator--live'}`}>
              <span /> {USE_MOCK_API ? 'Prototype workspace' : 'Support online'}
            </span>

            <button
              className="icon-button topbar-notifications"
              onClick={() => navigate('/app/notifications')}
              aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
            >
              <Bell size={19} />
              {unreadCount > 0 && <span className="notification-dot" />}
            </button>

            <button
              className="topbar-profile"
              onClick={() => navigate('/app/profile')}
              aria-label={`Open profile for ${user?.name || 'student'}`}
            >
              <span className="avatar">{initials(user?.name)}</span>
              <span className="topbar-profile__name">
                {user?.name?.split(' ')[0] || 'Student'}
              </span>
            </button>
          </div>
        </header>

        {/* No second page animation layer */}
        <div className="page-content">
          <div className="page-transition">
            <Outlet />
          </div>
        </div>

        <footer className="app-footer">
          <span>CampusFlow</span>
          <span>Student support, made easier.</span>
          <span><Activity size={13} /> {USE_MOCK_API ? 'Demo environment' : 'System operational'}</span>
        </footer>
        <CompanionWidget />
      </main>
    </div>
  );
}
