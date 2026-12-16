import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// US02: pages behind login. After logout, Back cannot reopen them.
export default function ProtectedRoute() {
  const { user, checking } = useAuth();
  if (checking) return <div className="page-loading">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Outlet />;
}
