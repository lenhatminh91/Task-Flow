import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';
import { createDueReminders } from '../notify.js';

// Sprint 3 – US16 notifications, US17 deadline reminders
const router = Router();
router.use(requireAuth);

const toNotification = (r) => ({
  id: r.id,
  type: r.type,
  message: r.message,
  read: !!r.is_read,
  createdAt: r.created_at,
  task: r.task_id ? { id: r.task_id, projectId: r.project_id, title: r.title } : null,
});

// GET /api/notifications – newest first, only for tasks of projects I still belong to
router.get('/', (req, res) => {
  createDueReminders(req.user.id); // US17
  const rows = db
    .prepare(
      `SELECT n.*, t.project_id, t.title FROM notifications n
       JOIN tasks t ON t.id = n.task_id
       JOIN project_members m ON m.project_id = t.project_id AND m.user_id = n.user_id
       WHERE n.user_id = ? ORDER BY n.created_at DESC, n.id DESC LIMIT 50`,
    )
    .all(req.user.id);
  const items = rows.map(toNotification);
  res.json({ items, unread: items.filter((n) => !n.read).length });
});

// PATCH /api/notifications/read-all – mark everything as read
router.patch('/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.status(204).end();
});

// PATCH /api/notifications/:id/read – mark one as read
router.patch('/:id/read', (req, res) => {
  const n = db.prepare('SELECT * FROM notifications WHERE id = ? AND user_id = ?').get(Number(req.params.id), req.user.id);
  if (!n) throw new HttpError(404, 'Notification not found.');
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(n.id);
  res.status(204).end();
});

export default router;
