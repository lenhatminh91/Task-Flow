import { Router } from 'express';
import { db, transaction } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';

const router = Router();
router.use(requireAuth);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Builds the Project shape described in the README.
function toProject(id) {
  const p = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  const members = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role, m.role AS project_role
         FROM project_members m JOIN users u ON u.id = m.user_id
        WHERE m.project_id = ?
        ORDER BY m.role = 'LEADER' DESC, m.joined_at`,
    )
    .all(id)
    .map((r) => ({ id: r.id, fullName: r.full_name, email: r.email, role: r.role, projectRole: r.project_role }));
  const { total, done } = db
    .prepare("SELECT COUNT(*) AS total, SUM(status = 'DONE') AS done FROM tasks WHERE project_id = ?")
    .get(id);

  return {
    id: p.id,
    name: p.name,
    description: p.description,
    startDate: p.start_date,
    endDate: p.end_date,
    createdAt: p.created_at,
    leader: members.find((m) => m.projectRole === 'LEADER') || null,
    members,
    memberCount: members.length,
    completion: total ? Math.round(((done || 0) / total) * 100) : 0,
  };
}

function membership(projectId, userId) {
  return db.prepare('SELECT role FROM project_members WHERE project_id = ? AND user_id = ?').get(projectId, userId);
}

// Not a member → 404 (do not reveal that the project exists).
function requireMember(req) {
  const id = Number(req.params.id);
  const m = Number.isInteger(id) ? membership(id, req.user.id) : null;
  if (!m) throw new HttpError(404, 'Project not found.');
  return { id, role: m.role };
}

function requireLeader(req) {
  const m = requireMember(req);
  if (m.role !== 'LEADER') throw new HttpError(403, 'Only the Project Leader can do this.');
  return m.id;
}

function readProjectBody(body) {
  const name = String(body?.name ?? '').trim();
  const description = String(body?.description ?? '').trim();
  const startDate = body?.startDate || null;
  const endDate = body?.endDate || null;
  if (!name) throw new HttpError(400, 'Project name is required.');
  if ((startDate && !DATE_RE.test(startDate)) || (endDate && !DATE_RE.test(endDate))) {
    throw new HttpError(400, 'Dates must use the format YYYY-MM-DD.');
  }
  if (startDate && endDate && endDate < startDate) throw new HttpError(400, 'End date cannot be before the start date.');
  return { name, description, startDate, endDate };
}

// US08 – View my projects (only projects the user belongs to)
router.get('/', (req, res) => {
  const ids = db
    .prepare(
      `SELECT p.id FROM projects p JOIN project_members m ON m.project_id = p.id
        WHERE m.user_id = ? ORDER BY p.created_at DESC, p.id DESC`,
    )
    .all(req.user.id);
  res.json(ids.map((r) => toProject(r.id)));
});

router.get('/:id', (req, res) => {
  res.json(toProject(requireMember(req).id));
});

// US05 – Create a project (creator becomes LEADER)
router.post('/', (req, res) => {
  const p = readProjectBody(req.body);
  const id = transaction(() => {
    const { lastInsertRowid } = db
      .prepare('INSERT INTO projects (name, description, start_date, end_date) VALUES (?, ?, ?, ?)')
      .run(p.name, p.description, p.startDate, p.endDate);
    db.prepare("INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'LEADER')").run(lastInsertRowid, req.user.id);
    return lastInsertRowid;
  });
  res.status(201).json(toProject(id));
});

// US06 – Edit a project (Leader only)
router.put('/:id', (req, res) => {
  const id = requireLeader(req);
  const p = readProjectBody(req.body);
  db.prepare('UPDATE projects SET name = ?, description = ?, start_date = ?, end_date = ? WHERE id = ?').run(
    p.name,
    p.description,
    p.startDate,
    p.endDate,
    id,
  );
  res.json(toProject(id));
});

// US06 – Delete a project (Leader only). Tasks and members go with it (ON DELETE CASCADE).
router.delete('/:id', (req, res) => {
  const id = requireLeader(req);
  db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  res.status(204).end();
});

// US07 – Invite a member by email (Leader only)
router.post('/:id/members', (req, res) => {
  const id = requireLeader(req);
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  if (!email) throw new HttpError(400, 'Enter an email address.');
  const user = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (!user) throw new HttpError(404, 'No account uses this email.');
  if (membership(id, user.id)) throw new HttpError(409, 'This person is already a member of the project.');
  db.prepare("INSERT INTO project_members (project_id, user_id, role) VALUES (?, ?, 'MEMBER')").run(id, user.id);
  res.status(201).json(toProject(id));
});

// US07 – Remove a member (Leader only; the Leader cannot be removed)
router.delete('/:id/members/:userId', (req, res) => {
  const id = requireLeader(req);
  const userId = Number(req.params.userId);
  const m = membership(id, userId);
  if (!m) throw new HttpError(404, 'This person is not a member of the project.');
  if (m.role === 'LEADER') throw new HttpError(400, 'The Project Leader cannot be removed.');
  transaction(() => {
    db.prepare('DELETE FROM project_members WHERE project_id = ? AND user_id = ?').run(id, userId);
    // The removed member's tasks in this project become unassigned.
    db.prepare('UPDATE tasks SET assignee_id = NULL WHERE project_id = ? AND assignee_id = ?').run(id, userId);
  });
  res.json(toProject(id));
});

export default router;
