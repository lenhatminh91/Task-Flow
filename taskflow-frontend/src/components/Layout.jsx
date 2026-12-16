import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usingMock } from '../api';
import NotificationBell from './NotificationBell';

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>TaskFlow</span>
        </div>
        <NotificationBell />
        <nav className="side-nav">
          <NavLink to="/projects">My projects</NavLink>
          <NavLink to="/profile">My profile</NavLink>
          {user.role === 'ADMIN' && <NavLink to="/admin">User accounts</NavLink>}
        </nav>
        <div className="sidebar-foot">
          <div className="user-chip">
            <span className="avatar">{user.fullName.charAt(0).toUpperCase()}</span>
            <div>
              <div className="user-name">{user.fullName}</div>
              <div className="user-email">{user.email}</div>
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-block" onClick={handleLogout}>
            Log out
          </button>
          {usingMock && <div className="mock-note">Demo mode: data is saved in this browser</div>}
        </div>
      </aside>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
