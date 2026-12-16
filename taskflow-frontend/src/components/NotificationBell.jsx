import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const ago = (iso) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : new Date(iso).toLocaleDateString('en-GB');
};

// US16 notifications and US17 deadline reminders: bell with unread count and a list.
export default function NotificationBell() {
  const [data, setData] = useState({ items: [], unread: 0 });
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const boxRef = useRef(null);
  const { user } = useAuth();

  // Skip when logged out (avoids a 401 right after logging out)
  const refresh = useCallback(() => (user ? api.listNotifications().then(setData).catch(() => {}) : Promise.resolve()), [user]);

  useEffect(() => { refresh(); }, [refresh, location.pathname]);
  useEffect(() => {
    const t = setInterval(refresh, 30000);
    return () => clearInterval(t);
  }, [refresh]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const openItem = async (n) => {
    setOpen(false);
    if (!n.read) await api.markNotificationRead(n.id).catch(() => {});
    refresh();
    if (n.task) navigate(`/projects/${n.task.projectId}?task=${n.task.id}`);
  };

  const readAll = async () => {
    await api.markAllNotificationsRead().catch(() => {});
    refresh();
  };

  return (
    <div className="notif" ref={boxRef}>
      <button type="button" className="notif-btn" aria-label={`Notifications, ${data.unread} unread`} aria-expanded={open} onClick={() => { setOpen((o) => !o); refresh(); }}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        <span>Notifications</span>
        {data.unread > 0 && <span className="notif-count">{data.unread}</span>}
      </button>
      {open && (
        <div className="notif-panel" role="dialog" aria-label="Notifications">
          <div className="notif-head">
            <strong>Notifications</strong>
            {data.unread > 0 && <button type="button" className="text-btn" onClick={readAll}>Mark all as read</button>}
          </div>
          {data.items.length === 0 && <p className="muted small notif-empty">No notifications yet.</p>}
          <ul className="notif-list">
            {data.items.map((n) => (
              <li key={n.id}>
                <button type="button" className={`notif-item${n.read ? '' : ' unread'}`} onClick={() => openItem(n)}>
                  <span className={`notif-type ${n.type === 'DUE_SOON' ? 'type-due' : 'type-assigned'}`}>{n.type === 'DUE_SOON' ? 'Reminder' : 'Assigned'}</span>
                  <span className="notif-msg">{n.message}</span>
                  <span className="muted small">{ago(n.createdAt)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
