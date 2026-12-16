import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { notifyAssigned } from '../notify.js';

// Sprint 2 – Tasks (US09 create, US10 assign, US11 deadline and priority, US14 change status)
const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const PRIORITIES = ['HIGH', 'MEDIUM', 'LOW'];
const STATUSES = ['TODO', 'IN_PROGRESS', 'DONE'];

const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Builds the Task shape described in the frontend README.
export function toTask(row) {
  const a = row.assignee_id ? db.prepare('SELECT id, full_name, email FROM users WHERE id = ?').get(row.assignee_id) : null;
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    assignee: a ? { id: a.id, fullName: a.full_name, email: a.email } : null,
    createdAt: row.created_at,
    overdue: !!row.due_date && row.due_date < todayISO() && row.status !== 'DONE',
  };
}

export const membership = (projectId, userId) =>
  db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, userId);

// Not a member → 404 (do not reveal that the project exists).
function requireMember(projectId, userId) {
  const m = Number.isInteger(projectId) ? membership(projectId, userId) : null;
  if (!m) throw new HttpError(404, 'Project not found.');
  return m.role;
}

// Finds a task the user can see (member of its project), else 404.
export function findTask(req) {
  const id = Number(req.params.taskId);
  const row = Number.isInteger(id) ? db.prepare('SELECT * FROM tasks WHERE id = ?').get(id) : null;
  if (!row || !membership(row.project_id, req.user.id)) throw new HttpError(404, 'Task not found.');
  return { row, role: membership(row.project_id, req.user.id).role };
}

// Validates the body of create/update. `oldDueDate` allows keeping an existing past deadline.
function readTaskBody(body, projectId, oldDueDate) {
  const title = String(body?.title ?? '').trim();
  const description = String(body?.description ?? '').trim();
  const priority = String(body?.priority ?? 'MEDIUM').toUpperCase();
  const dueDate = body?.dueDate || null;
  const rawAssignee = body?.assigneeId;
  const assigneeId = rawAssignee === null || rawAssignee === undefined || rawAssignee === '' ? null : Number(rawAssignee);

  if (!title) throw new HttpError(400, 'Task title is required.');
  if (!PRIORITIES.includes(priority)) throw new HttpError(400, 'Priority must be HIGH, MEDIUM or LOW.');
  if (dueDate && !DATE_RE.test(dueDate)) throw new HttpError(400, 'Dates must use the format YYYY-MM-DD.');
  if (dueDate && dueDate < todayISO() && dueDate !== oldDueDate) {
    throw new HttpError(400, 'The deadline cannot be in the past.');
  }
  if (assigneeId !== null && !membership(projectId, assigneeId)) {
    throw new HttpError(400, 'The assignee must be a member of this project.');
  }
  return { title, description, priority, dueDate, assigneeId };
}

// GET /api/projects/:id/tasks – all tasks of a project (members only)
router.get('/projects/:id/tasks', (req, res) => {
  const projectId = Number(req.params.id);
  requireMember(projectId, req.user.id);
  const rows = db.prepare('SELECT * FROM tasks WHERE project_id = ? ORDER BY created_at, id').all(projectId);
  res.json(rows.map(toTask));
});

// POST /api/projects/:id/tasks – create a task (Leader only, starts as TODO)
router.post('/projects/:id/tasks', (req, res) => {
  const projectId = Number(req.params.id);
  if (requireMember(projectId, req.user.id) !== 'LEADER') throw new HttpError(403, 'Only the Project Leader can do this.');
  const t = readTaskBody(req.body, projectId, null);
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO tasks (project_id, title, description, priority, assignee_id, due_date, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(projectId, t.title, t.description, t.priority, t.assigneeId, t.dueDate, new Date().toISOString());
  const created = db.prepare('SELECT * FROM tasks WHERE id = ?').get(lastInsertRowid);
  notifyAssigned(created, req.user.id); // US16
  res.status(201).json(toTask(created));
});

// PUT /api/tasks/:taskId – edit a task (Leader only)
router.put('/tasks/:taskId', (req, res) => {
  const { row, role } = findTask(req);
  if (role !== 'LEADER') throw new HttpError(403, 'Only the Project Leader can do this.');
  const t = readTaskBody(req.body, row.project_id, row.due_date);
  db.prepare('UPDATE tasks SET title = ?, description = ?, priority = ?, assignee_id = ?, due_date = ? WHERE id = ?').run(
    t.title,
    t.description,
    t.priority,
    t.assigneeId,
    t.dueDate,
    row.id,
  );
  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(row.id);
  if (updated.assignee_id !== row.assignee_id) notifyAssigned(updated, req.user.id); // US16: only when the assignee changes
  res.json(toTask(updated));
});

// PATCH /api/tasks/:taskId/status – move on the Kanban board (Leader or the assignee)
router.patch('/tasks/:taskId/status', (req, res) => {
  const { row, role } = findTask(req);
  const status = String(req.body?.status ?? '');
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Status must be TODO, IN_PROGRESS or DONE.');
  if (role !== 'LEADER' && row.assignee_id !== req.user.id) {
    throw new HttpError(403, 'Only the Project Leader or the assignee can change the status.');
  }
  db.prepare('UPDATE tasks SET status = ? WHERE id = ?').run(status, row.id);
  res.json(toTask(db.prepare('SELECT * FROM tasks WHERE id = ?').get(row.id)));
});

// DELETE /api/tasks/:taskId – delete a task (Leader only)
router.delete('/tasks/:taskId', (req, res) => {
  const { row, role } = findTask(req);
  if (role !== 'LEADER') throw new HttpError(403, 'Only the Project Leader can do this.');
  db.prepare('DELETE FROM tasks WHERE id = ?').run(row.id);
  res.status(204).end();
});

// GET /api/projects/:id/stats – dashboard (US18 completion, US19 overdue tasks, US20 workload per member)
router.get('/projects/:id/stats', (req, res) => {
  const projectId = Number(req.params.id);
  requireMember(projectId, req.user.id);
  const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ?').all(projectId);
  const byStatus = { TODO: 0, IN_PROGRESS: 0, DONE: 0 };
  for (const t of tasks) byStatus[t.status] += 1;
  const today = todayISO();
  const dayMs = 24 * 3600 * 1000;
  const overdue = tasks
    .filter((t) => t.due_date && t.due_date < today && t.status !== 'DONE')
    .map((t) => ({
      ...toTask(t),
      daysOverdue: Math.round((Date.parse(today) - Date.parse(t.due_date)) / dayMs),
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue);
  const members = db
    .prepare(
      `SELECT u.id, u.full_name FROM project_members m JOIN users u ON u.id = m.user_id
       WHERE m.project_id = ? ORDER BY m.role = 'LEADER' DESC, u.full_name`,
    )
    .all(projectId);
  const workload = members.map((m) => {
    const mine = tasks.filter((t) => t.assignee_id === m.id);
    return {
      member: { id: m.id, fullName: m.full_name },
      open: mine.filter((t) => t.status !== 'DONE').length,
      done: mine.filter((t) => t.status === 'DONE').length,
    };
  });
  res.json({
    total: tasks.length,
    byStatus,
    completion: tasks.length ? Math.round((byStatus.DONE / tasks.length) * 100) : 0,
    overdue,
    workload,
    unassigned: tasks.filter((t) => !t.assignee_id).length,
  });
});

export default router;
