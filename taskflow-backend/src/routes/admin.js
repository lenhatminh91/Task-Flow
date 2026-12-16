import { Router } from 'express';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth } from '../auth.js';

// Sprint 2 – US03 Admin manages user accounts
const router = Router();
router.use(requireAuth);
router.use((req, res, next) => {
  if (req.user.role !== 'ADMIN') throw new HttpError(403, 'Only an administrator can do this.');
  next();
});

const toAdminUser = (r) => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  role: r.role,
  locked: !!r.locked,
  createdAt: r.created_at,
});

// GET /api/admin/users – every account, with locked and createdAt
router.get('/users', (req, res) => {
  res.json(db.prepare('SELECT * FROM users ORDER BY id').all().map(toAdminUser));
});

// PATCH /api/admin/users/:id – lock or unlock an account
router.patch('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  if (typeof req.body?.locked !== 'boolean') throw new HttpError(400, 'locked must be true or false.');
  if (id === req.user.id) throw new HttpError(400, 'You cannot lock your own account.');
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, 'User not found.');
  db.prepare('UPDATE users SET locked = ? WHERE id = ?').run(req.body.locked ? 1 : 0, id);
  res.json(toAdminUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id)));
});

export default router;
