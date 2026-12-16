import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import Modal from '../components/Modal';
import ProjectForm from '../components/ProjectForm';

const fmt = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB') : '—');

// US08 – View my projects, US05 – Create a project
export default function ProjectsPage() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api.listProjects().then(setProjects).catch((err) => setError(err.message));
  }, []);

  const handleCreate = async (form) => {
    const project = await api.createProject(form);
    setCreating(false);
    navigate(`/projects/${project.id}`);
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>My projects</h1>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
          + New project
        </button>
      </header>

      {error && <div className="alert">{error}</div>}
      {!projects && !error && <p className="muted">Loading projects…</p>}

      {projects && projects.length === 0 && (
        <div className="empty">
          <h2>No projects yet</h2>
          <p>Create your first project, or ask a Project Leader to invite you.</p>
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            + New project
          </button>
        </div>
      )}

      {projects && projects.length > 0 && (
        <div className="card-grid">
          {projects.map((p) => (
            <Link key={p.id} to={`/projects/${p.id}`} className="project-card">
              <div className="project-card-name">{p.name}</div>
              <div className="muted small">
                Leader: {p.leader?.fullName || '—'} · {p.memberCount} {p.memberCount === 1 ? 'member' : 'members'}
              </div>
              <div className="progress" aria-label={`${p.completion}% completed`}>
                <div className="progress-bar" style={{ width: `${p.completion}%` }} />
              </div>
              <div className="muted small">
                {p.completion}% completed · Due {fmt(p.endDate)}
              </div>
            </Link>
          ))}
        </div>
      )}

      {creating && (
        <Modal title="New project" onClose={() => setCreating(false)}>
          <ProjectForm submitLabel="Create project" onSubmit={handleCreate} onCancel={() => setCreating(false)} />
        </Modal>
      )}
    </div>
  );
}
