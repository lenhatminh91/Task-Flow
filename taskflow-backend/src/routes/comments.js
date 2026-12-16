import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { findTask } from './tasks.js';

// Sprint 3 – US15 Comment on a task (project members only)
const router = Router();
router.use(requireAuth);

const toComment = (r) => ({
  id: r.id,
  taskId: r.task_id,
  author: { id: r.user_id, fullName: r.full_name },
  content: r.content,
  createdAt: r.created_at,
});
const SELECT = `SELECT c.*, u.full_name FROM comments c JOIN users u ON u.id = c.user_id`;

// GET /api/tasks/:taskId/comments – oldest first
router.get('/tasks/:taskId/comments', (req, res) => {
  const { row } = findTask(req);
  res.json(db.prepare(`${SELECT} WHERE c.task_id = ? ORDER BY c.created_at, c.id`).all(row.id).map(toComment));
});

// POST /api/tasks/:taskId/comments – { content }
router.post('/tasks/:taskId/comments', (req, res) => {
  const { row } = findTask(req);
  const content = String(req.body?.content ?? '').trim();
  if (!content) throw new HttpError(400, 'Comment cannot be empty.');
  if (content.length > 1000) throw new HttpError(400, 'Comment must be at most 1000 characters.');
  const { lastInsertRowid } = db
    .prepare('INSERT INTO comments (task_id, user_id, content, created_at) VALUES (?, ?, ?, ?)')
    .run(row.id, req.user.id, content, new Date().toISOString());
  res.status(201).json(toComment(db.prepare(`${SELECT} WHERE c.id = ?`).get(lastInsertRowid)));
});

// DELETE /api/comments/:commentId – only the author can delete their own comment
router.delete('/comments/:commentId', (req, res) => {
  const c = db.prepare('SELECT * FROM comments WHERE id = ?').get(Number(req.params.commentId));
  const task = c && db.prepare('SELECT project_id FROM tasks WHERE id = ?').get(c.task_id);
  const member = task && db.prepare('SELECT 1 FROM project_members WHERE project_id = ? AND user_id = ?').get(task.project_id, req.user.id);
  if (!member) throw new HttpError(404, 'Comment not found.');
  if (c.user_id !== req.user.id) throw new HttpError(403, 'You can only delete your own comments.');
  db.prepare('DELETE FROM comments WHERE id = ?').run(c.id);
  res.status(204).end();
});

export default router;
