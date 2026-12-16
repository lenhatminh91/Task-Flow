export const STATUSES = [
  { key: 'TODO', label: 'To Do' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'DONE', label: 'Done' },
];

export const PRIORITIES = [
  { key: 'HIGH', label: 'High' },
  { key: 'MEDIUM', label: 'Medium' },
  { key: 'LOW', label: 'Low' },
];

export const priorityLabel = (key) => PRIORITIES.find((p) => p.key === key)?.label || key;
export const statusLabel = (key) => STATUSES.find((s) => s.key === key)?.label || key;

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-GB') : '—');

// US11: a task is overdue when its deadline has passed and it is not Done.
export const isOverdue = (t) => !!t.dueDate && t.dueDate < todayISO() && t.status !== 'DONE';

// US17: a task due today that is not Done is highlighted on the board.
export const isDueToday = (t) => t.dueDate === todayISO() && t.status !== 'DONE';

// US14: only the Leader or the assignee can move a task.
export const canMove = (task, user, isLeader) => isLeader || task.assignee?.id === user.id;
