import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { homeForRole, normalizeRole } from '../utils/roles';

export default function ProtectedRoute({ allowedRoles = ['STUDENT'] }) {
  const { isAuthenticated, user, restoringSession } = useAuth();
  const location = useLocation();
  if (restoringSession) {
    return (
      <div className="ops-loading">
        <span className="button-spinner" /> Restoring session...
      </div>
    );
  }
  const normalizedAllowedRoles = allowedRoles.map(normalizeRole);
  if (!isAuthenticated) {
    const loginPath = normalizedAllowedRoles.includes('STUDENT') ? '/login' : '/staff/login';
    return <Navigate to={loginPath} replace state={{ from: location }} />;
  }
  if (!normalizedAllowedRoles.includes(normalizeRole(user?.role))) {
    return <Navigate to={homeForRole(user?.role)} replace />;
  }
  return <Outlet />;
}
