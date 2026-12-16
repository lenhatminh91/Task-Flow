import { NavLink } from 'react-router-dom';

export default function AuthShell({ children }) {
  return (
    <div className="auth-page">
      <section className="auth-intro">
        <div className="brand brand-lg">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>TaskFlow</span>
        </div>
        <h1>Know who is doing what, and what is late.</h1>
        <p>Create projects, assign tasks, track progress on a Kanban board and see deadlines at a glance.</p>
      </section>
      <section className="auth-card">
        <div className="tabs" role="tablist">
          <NavLink to="/login" role="tab">Log in</NavLink>
          <NavLink to="/register" role="tab">Register</NavLink>
        </div>
        {children}
      </section>
    </div>
  );
}
