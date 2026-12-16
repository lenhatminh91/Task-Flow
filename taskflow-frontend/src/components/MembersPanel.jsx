import { useState } from 'react';
import { api } from '../api';

// US07 – invite and remove members
export default function MembersPanel({ project, isLeader, onChange }) {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const invite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return setMsg({ type: 'error', text: 'Enter an email address.' });
    setBusy(true);
    try {
      onChange(await api.inviteMember(project.id, email));
      setMsg({ type: 'success', text: `${email.trim()} was added to the project.` });
      setEmail('');
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (m) => {
    setBusy(true);
    try {
      onChange(await api.removeMember(project.id, m.id));
      setMsg({ type: 'success', text: `${m.fullName} was removed from the project.` });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel members-panel">
      <h2>Members ({project.memberCount})</h2>
      <ul className="member-list">
        {project.members.map((m) => (
          <li key={m.id}>
            <span className="avatar">{m.fullName.charAt(0).toUpperCase()}</span>
            <div className="member-info">
              <div>{m.fullName}</div>
              <div className="muted small">{m.email}</div>
            </div>
            <span className={`badge ${m.projectRole === 'LEADER' ? 'badge-strong' : ''}`}>{m.projectRole === 'LEADER' ? 'Leader' : 'Member'}</span>
            {isLeader && m.projectRole !== 'LEADER' && (
              <button type="button" className="link-btn" disabled={busy} onClick={() => remove(m)}>Remove</button>
            )}
          </li>
        ))}
      </ul>
      {isLeader && (
        <form className="invite" onSubmit={invite} noValidate>
          <label htmlFor="invite-email">Invite a member by email</label>
          <div className="invite-row">
            <input id="invite-email" type="email" placeholder="name@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <button type="submit" className="btn btn-primary" disabled={busy}>Invite</button>
          </div>
        </form>
      )}
      {msg && <div className={msg.type === 'error' ? 'alert' : 'success'}>{msg.text}</div>}
    </section>
  );
}
