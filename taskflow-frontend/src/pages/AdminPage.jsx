import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const fmt = (iso) => (iso ? new Date(iso).toLocaleDateString('en-GB') : '—');

// US03 – Admin views all accounts and locks accounts
export default function AdminPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (user.role === 'ADMIN') api.adminListUsers().then(setUsers).catch((e) => setError(e.message));
  }, [user.role]);

  if (user.role !== 'ADMIN') return <Navigate to="/projects" replace />;

  const toggle = async (u) => {
    setBusyId(u.id);
    setError('');
    try {
      const updated = await api.adminSetLocked(u.id, !u.locked);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, ...updated } : x)));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>User accounts</h1>
      </header>
      {error && <div className="alert">{error}</div>}
      {!users && !error && <p className="muted">Loading accounts…</p>}
      {users && (
        <div className="table-box">
          <table className="data-table">
            <thead>
              <tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th>Status</th><th><span className="sr-only">Action</span></th></tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>{u.fullName}</td>
                  <td>{u.email}</td>
                  <td>{u.role === 'ADMIN' ? 'Admin' : 'User'}</td>
                  <td>{fmt(u.createdAt)}</td>
                  <td><span className={`badge ${u.locked ? 'badge-danger' : 'badge-ok'}`}>{u.locked ? 'Locked' : 'Active'}</span></td>
                  <td className="cell-action">
                    {u.id !== user.id && (
                      <button type="button" className={`btn btn-sm ${u.locked ? 'btn-ghost' : 'btn-danger'}`} disabled={busyId === u.id} onClick={() => toggle(u)}>
                        {u.locked ? 'Unlock' : 'Lock'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
