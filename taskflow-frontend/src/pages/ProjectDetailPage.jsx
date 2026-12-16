import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';
import ProjectForm from '../components/ProjectForm';
import TaskForm from '../components/TaskForm';
import TaskBoard from '../components/TaskBoard';
import TaskDetail from '../components/TaskDetail';
import MembersPanel from '../components/MembersPanel';
import ProjectDashboard from '../components/ProjectDashboard';
import { canMove, fmtDate } from '../components/taskUtils';

// Project page: Kanban board (Sprint 2), dashboard (Sprint 3) and members (Sprint 1)
export default function ProjectDetailPage() {
  const { id } = useParams();
  const projectId = Number(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [tab, setTab] = useState('board');
  const [modal, setModal] = useState(null); // 'edit' | 'delete' | 'newTask'
  const [openTaskId, setOpenTaskId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  // US16: a notification opens the related task (?task=<id>)
  const taskParam = Number(searchParams.get('task')) || null;
  useEffect(() => {
    if (taskParam) {
      setTab('board');
      setOpenTaskId(taskParam);
      setSearchParams({}, { replace: true });
    }
  }, [taskParam, setSearchParams]);

  const reload = useCallback(async () => {
    try {
      const [p, t] = await Promise.all([api.getProject(projectId), api.listTasks(projectId)]);
      setProject(p);
      setTasks(t);
    } catch (err) {
      setLoadError(err.message);
    }
  }, [projectId]);

  useEffect(() => { reload(); }, [reload]);

  if (loadError) {
    return (
      <div className="page">
        <div className="alert">{loadError}</div>
        <Link to="/projects">Back to my projects</Link>
      </div>
    );
  }
  if (!project) return <div className="page muted">Loading project…</div>;

  const isLeader = project.leader?.id === user.id;
  const openTask = tasks.find((t) => t.id === openTaskId) || null;

  // Background refresh of completion %; ignore errors if the user has left the page or logged out.
  const refreshProject = () => api.getProject(projectId).then(setProject).catch(() => {});

  const createTask = async (body) => {
    const t = await api.createTask(projectId, body);
    setTasks((prev) => [...prev, t]);
    setModal(null);
    refreshProject();
  };

  const updateTask = async (task, body) => {
    const t = await api.updateTask(task.id, body);
    setTasks((prev) => prev.map((x) => (x.id === t.id ? t : x)));
  };

  const moveTask = async (task, status) => {
    const before = tasks;
    setTasks((prev) => prev.map((x) => (x.id === task.id ? { ...x, status } : x))); // optimistic
    try {
      const t = await api.updateTaskStatus(task.id, status);
      setTasks((prev) => prev.map((x) => (x.id === t.id ? t : x)));
      refreshProject();
    } catch (err) {
      setTasks(before);
      throw err;
    }
  };

  const deleteTask = async (task) => {
    await api.deleteTask(task.id);
    setTasks((prev) => prev.filter((x) => x.id !== task.id));
    setOpenTaskId(null);
    refreshProject();
  };

  const updateProject = async (form) => {
    setProject(await api.updateProject(projectId, form));
    setModal(null);
  };

  const deleteProject = async () => {
    setBusy(true);
    await api.deleteProject(projectId);
    navigate('/projects', { replace: true });
  };

  return (
    <div className="page page-wide">
      <div className="crumbs">
        <Link to="/projects">My projects</Link> / <span>{project.name}</span>
      </div>
      <header className="page-head">
        <div>
          <h1>{project.name}</h1>
          <p className="muted">
            {(project.startDate || project.endDate) && `${fmtDate(project.startDate)} – ${fmtDate(project.endDate)} · `}
            Leader: {project.leader?.fullName} · {project.completion}% completed
          </p>
        </div>
        <div className="head-actions">
          {isLeader && tab === 'board' && (
            <button type="button" className="btn btn-primary" onClick={() => setModal('newTask')}>+ New task</button>
          )}
          {isLeader && (
            <>
              <button type="button" className="btn btn-ghost" onClick={() => setModal('edit')}>Edit</button>
              <button type="button" className="btn btn-danger" onClick={() => setModal('delete')}>Delete</button>
            </>
          )}
        </div>
      </header>

      <div className="tabs-line" role="tablist" aria-label="Project sections">
        <button type="button" role="tab" aria-selected={tab === 'board'} className={tab === 'board' ? 'tab active' : 'tab'} onClick={() => setTab('board')}>
          Board ({tasks.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === 'dashboard'} className={tab === 'dashboard' ? 'tab active' : 'tab'} onClick={() => setTab('dashboard')}>
          Dashboard
        </button>
        <button type="button" role="tab" aria-selected={tab === 'members'} className={tab === 'members' ? 'tab active' : 'tab'} onClick={() => setTab('members')}>
          Members ({project.memberCount})
        </button>
      </div>

      {tab === 'board' && (
        <TaskBoard tasks={tasks} members={project.members} user={user} isLeader={isLeader} onOpen={(t) => setOpenTaskId(t.id)} onMove={moveTask} />
      )}

      {tab === 'dashboard' && (
        <ProjectDashboard projectId={projectId} version={tasks} onOpenTask={(id) => setOpenTaskId(id)} />
      )}

      {tab === 'members' && (
        <div className="detail-grid">
          <section className="panel">
            <h2>About</h2>
            <p>{project.description || <span className="muted">No description.</span>}</p>
            <div className="progress" aria-label={`${project.completion}% completed`}>
              <div className="progress-bar" style={{ width: `${project.completion}%` }} />
            </div>
            <p className="muted small">{project.completion}% completed</p>
          </section>
          <MembersPanel project={project} isLeader={isLeader} onChange={(p) => { setProject(p); reload(); }} />
        </div>
      )}

      {modal === 'newTask' && (
        <Modal title="New task" onClose={() => setModal(null)}>
          <TaskForm members={project.members} submitLabel="Create task" onSubmit={createTask} onCancel={() => setModal(null)} />
        </Modal>
      )}

      {modal === 'edit' && (
        <Modal title="Edit project" onClose={() => setModal(null)}>
          <ProjectForm initial={project} submitLabel="Save changes" onSubmit={updateProject} onCancel={() => setModal(null)} />
        </Modal>
      )}

      {modal === 'delete' && (
        <Modal title="Delete project?" onClose={() => setModal(null)}>
          <p><strong>{project.name}</strong> and all of its tasks will be deleted. This cannot be undone.</p>
          <div className="form-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setModal(null)}>Cancel</button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={deleteProject}>Delete project</button>
          </div>
        </Modal>
      )}

      {openTask && (
        <TaskDetail
          key={openTask.id}
          task={openTask}
          user={user}
          members={project.members}
          isLeader={isLeader}
          canMoveTask={canMove(openTask, user, isLeader)}
          onClose={() => setOpenTaskId(null)}
          onUpdate={updateTask}
          onStatus={moveTask}
          onDelete={deleteTask}
        />
      )}
    </div>
  );
}
