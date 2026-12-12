import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import AppShell from './components/layout/AppShell';
import { useAuth } from './context/AuthContext';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import StaffLogin from './pages/auth/StaffLogin';
import PortalSelection from './pages/auth/PortalSelection';
import AIAnalysis from './pages/student/AIAnalysis';
import MyTickets from './pages/student/MyTickets';
import Notifications from './pages/student/Notifications';
import Profile from './pages/student/Profile';
import StudentDashboard from './pages/student/StudentDashboard';
import SubmitConcern from './pages/student/SubmitConcern';
import TicketDetails from './pages/student/TicketDetails';
import ProtectedRoute from './routes/ProtectedRoute';
import { homeForRole } from './utils/roles';

const StaffAdminShell = lazy(() => import('./components/layout/StaffAdminShell'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const Analytics = lazy(() => import('./pages/admin/Analytics'));
const ManageDepartments = lazy(() => import('./pages/admin/ManageDepartments'));
const ManageTickets = lazy(() => import('./pages/admin/ManageTickets'));
const ManageUsers = lazy(() => import('./pages/admin/ManageUsers'));
const AssignedTickets = lazy(() => import('./pages/staff/AssignedTickets'));
const ManageTicket = lazy(() => import('./pages/staff/ManageTicket'));
const StaffDashboard = lazy(() => import('./pages/staff/StaffDashboard'));

function PublicOnly({ children }) {
  const { isAuthenticated, user } = useAuth();
  return isAuthenticated ? <Navigate to={homeForRole(user?.role)} replace /> : children;
}

export default function App() {
  return (
    <Suspense fallback={<div className="ops-loading"><span className="button-spinner" /> Loading workspace...</div>}>
      <Routes>
        <Route path="/" element={<PortalSelection />} />
        <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
        <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
        <Route path="/staff/login" element={<PublicOnly><StaffLogin expectedRole="STAFF" /></PublicOnly>} />
        <Route path="/admin/login" element={<PublicOnly><StaffLogin expectedRole="ADMIN" /></PublicOnly>} />
        <Route element={<ProtectedRoute />}>
          <Route path="/app" element={<AppShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StudentDashboard />} />
            <Route path="submit" element={<SubmitConcern />} />
            <Route path="analysis" element={<AIAnalysis />} />
            <Route path="tickets" element={<MyTickets />} />
            <Route path="tickets/:ticketId" element={<TicketDetails />} />
            <Route path="notifications" element={<Notifications />} />
            <Route path="profile" element={<Profile />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['STAFF']} />}>
          <Route path="/staff" element={<StaffAdminShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<StaffDashboard />} />
            <Route path="tickets" element={<AssignedTickets />} />
            <Route path="tickets/:ticketId" element={<ManageTicket />} />
          </Route>
        </Route>
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="/admin" element={<StaffAdminShell />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="tickets" element={<ManageTickets />} />
            <Route path="tickets/:ticketId" element={<ManageTicket />} />
            <Route path="users" element={<ManageUsers />} />
            <Route path="departments" element={<ManageDepartments />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
