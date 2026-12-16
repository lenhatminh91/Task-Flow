import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db } from '../db.js';
import { HttpError } from '../errors.js';
import { requireAuth, signToken, toUser } from '../auth.js';

const router = Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// US01 – Register an account
router.post('/register', (req, res) => {
  const fullName = String(req.body?.fullName ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!fullName) throw new HttpError(400, 'Full name is required.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters.');
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    throw new HttpError(409, 'This email is already registered.');
  }

  const hash = bcrypt.hashSync(password, 10);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)')
    .run(fullName, email, hash);
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(lastInsertRowid);
  res.status(201).json(toUser(row));
});

// US02 – Log in (one generic message for wrong email or wrong password)
router.post('/login', (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    throw new HttpError(401, 'Incorrect email or password.');
  }
  if (row.locked) throw new HttpError(403, 'Your account has been locked.');

  const user = toUser(row);
  res.json({ token: signToken(user), user });
});

router.get('/me', requireAuth, (req, res) => res.json(req.user));

// US04 – Edit profile (full name)
router.put('/me', requireAuth, (req, res) => {
  const fullName = String(req.body?.fullName ?? '').trim();
  if (!fullName) throw new HttpError(400, 'Full name is required.');
  db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(fullName, req.user.id);
  res.json(toUser(db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)));
});

// US04 – Change password (needs the current password)
router.put('/me/password', requireAuth, (req, res) => {
  const currentPassword = String(req.body?.currentPassword ?? '');
  const newPassword = String(req.body?.newPassword ?? '');
  const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(currentPassword, row.password_hash)) throw new HttpError(400, 'The current password is incorrect.');
  if (newPassword.length < 8) throw new HttpError(400, 'The new password must be at least 8 characters.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(bcrypt.hashSync(newPassword, 10), req.user.id);
  res.status(204).end();
});

export default router;
