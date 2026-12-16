import { useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

// US04 – edit profile and change password
export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [fullName, setFullName] = useState(user.fullName);
  const [profileMsg, setProfileMsg] = useState(null);
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [pwMsg, setPwMsg] = useState(null);
  const [busy, setBusy] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    if (!fullName.trim()) return setProfileMsg({ type: 'error', text: 'Full name is required.' });
    setBusy(true);
    try {
      setUser(await api.updateProfile({ fullName }));
      setProfileMsg({ type: 'success', text: 'Profile saved.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8) return setPwMsg({ type: 'error', text: 'The new password must be at least 8 characters.' });
    if (pw.next !== pw.confirm) return setPwMsg({ type: 'error', text: 'The new passwords do not match.' });
    setBusy(true);
    try {
      await api.changePassword({ currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      setPwMsg({ type: 'success', text: 'Password changed.' });
    } catch (err) {
      setPwMsg({ type: 'error', text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const msg = (m) => m && <div className={m.type === 'error' ? 'alert' : 'success'}>{m.text}</div>;

  return (
    <div className="page">
      <header className="page-head"><h1>My profile</h1></header>
      <div className="detail-grid">
        <section className="panel">
          <h2>Profile</h2>
          <form className="form" onSubmit={saveProfile} noValidate>
            <div className="field">
              <label htmlFor="pf-name">Full name</label>
              <input id="pf-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pf-email">Email</label>
              <input id="pf-email" value={user.email} disabled />
            </div>
            {msg(profileMsg)}
            <div className="form-actions"><button type="submit" className="btn btn-primary" disabled={busy}>Save profile</button></div>
          </form>
        </section>
        <section className="panel">
          <h2>Change password</h2>
          <form className="form" onSubmit={savePassword} noValidate>
            <div className="field">
              <label htmlFor="pw-cur">Current password</label>
              <input id="pw-cur" type="password" autoComplete="current-password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pw-new">New password (at least 8 characters)</label>
              <input id="pw-new" type="password" autoComplete="new-password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} />
            </div>
            <div className="field">
              <label htmlFor="pw-conf">Confirm new password</label>
              <input id="pw-conf" type="password" autoComplete="new-password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} />
            </div>
            {msg(pwMsg)}
            <div className="form-actions"><button type="submit" className="btn btn-primary" disabled={busy}>Change password</button></div>
          </form>
        </section>
      </div>
    </div>
  );
}
