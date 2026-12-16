import { db } from './db.js';

// US16: tell a member that a task was assigned to them (not when they assign it to themselves).
export function notifyAssigned(taskRow, actorId) {
  if (!taskRow.assignee_id || taskRow.assignee_id === actorId) return;
  const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(taskRow.project_id);
  db.prepare(
    `INSERT INTO notifications (user_id, task_id, type, message, created_at) VALUES (?, ?, 'ASSIGNED', ?, ?)`,
  ).run(taskRow.assignee_id, taskRow.id, `You were assigned "${taskRow.title}" in ${project?.name ?? 'a project'}.`, new Date().toISOString());
}

const isoDate = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// US17: create one reminder for each of my tasks that is not Done and is due today or tomorrow (within 24 hours).
export function createDueReminders(userId) {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 3600 * 1000);
  const rows = db
    .prepare(
      `SELECT t.id, t.title, t.due_date FROM tasks t
       JOIN project_members m ON m.project_id = t.project_id AND m.user_id = t.assignee_id
       WHERE t.assignee_id = ? AND t.status <> 'DONE' AND t.due_date IS NOT NULL AND t.due_date BETWEEN ? AND ?`,
    )
    .all(userId, isoDate(today), isoDate(tomorrow));
  const insert = db.prepare(
    `INSERT OR IGNORE INTO notifications (user_id, task_id, type, message, created_at) VALUES (?, ?, 'DUE_SOON', ?, ?)`,
  );
  for (const t of rows) {
    const when = t.due_date === isoDate(today) ? 'today' : 'tomorrow';
    insert.run(userId, t.id, `"${t.title}" is due ${when}.`, new Date().toISOString());
  }
}
