import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { db } from './db.js';
import { HttpError } from './errors.js';

export const toUser = (row) => ({ id: row.id, fullName: row.full_name, email: row.email, role: row.role });

export const signToken = (user) => jwt.sign({ sub: user.id }, config.jwtSecret, { expiresIn: '7d' });

// Protects a route: needs "Authorization: Bearer <token>".
export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new HttpError(401, 'Please log in.');
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
  if (!row) throw new HttpError(401, 'Please log in.');
  if (row.locked) throw new HttpError(403, 'Your account has been locked.');
  req.user = toUser(row);
  next();
}
