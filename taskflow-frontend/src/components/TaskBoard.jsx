import { useMemo, useState } from 'react';
import TaskCard from './TaskCard';
import { PRIORITIES, STATUSES, canMove } from './taskUtils';

// US12 search and filter · US13 Kanban board · US14 drag and drop
export default function TaskBoard({ tasks, members, user, isLeader, onOpen, onMove }) {
  const [filters, setFilters] = useState({ q: '', assignee: '', priority: '', status: '', mine: false });
  const [dragging, setDragging] = useState(null);
  const [overCol, setOverCol] = useState(null);
  const [error, setError] = useState('');
  const set = (key) => (e) => setFilters({ ...filters, [key]: e.target.value });

  const visible = useMemo(() => tasks.filter((t) => {
    if (filters.q && !t.title.toLowerCase().includes(filters.q.trim().toLowerCase())) return false;
    if (filters.assignee === 'none' && t.assignee) return false;
    if (filters.assignee && filters.assignee !== 'none' && String(t.assignee?.id) !== filters.assignee) return false;
    if (filters.priority && t.priority !== filters.priority) return false;
    if (filters.status && t.status !== filters.status) return false;
    if (filters.mine && t.assignee?.id !== user.id) return false;
    return true;
  }), [tasks, filters, user.id]);

  const columns = filters.status ? STATUSES.filter((s) => s.key === filters.status) : STATUSES;
  const active = filters.q || filters.assignee || filters.priority || filters.status || filters.mine;

  const drop = async (e, status) => {
    e.preventDefault();
    setOverCol(null);
    const id = Number(e.dataTransfer.getData('text/plain'));
    const task = tasks.find((t) => t.id === id);
    setDragging(null);
    if (!task || task.status === status) return;
    if (!canMove(task, user, isLeader)) return setError('Only the assignee or the Project Leader can move this task.');
    setError('');
    try {
      await onMove(task, status);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="board-wrap">
      <div className="filters" role="search">
        <div className="field filter-q">
          <label htmlFor="f-q">Search</label>
          <input id="f-q" placeholder="Task title" value={filters.q} onChange={set('q')} />
        </div>
        <div className="field">
          <label htmlFor="f-assignee">Assignee</label>
          <select id="f-assignee" value={filters.assignee} onChange={set('assignee')}>
            <option value="">All</option>
            <option value="none">Unassigned</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.fullName}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-priority">Priority</label>
          <select id="f-priority" value={filters.priority} onChange={set('priority')}>
            <option value="">All</option>
            {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-status">Status</label>
          <select id="f-status" value={filters.status} onChange={set('status')}>
            <option value="">All</option>
            {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </div>
        <button type="button" className={`btn ${filters.mine ? 'btn-primary' : 'btn-ghost'}`} aria-pressed={filters.mine} onClick={() => setFilters({ ...filters, mine: !filters.mine })}>
          My tasks
        </button>
        {active && (
          <button type="button" className="link-btn link-plain" onClick={() => setFilters({ q: '', assignee: '', priority: '', status: '', mine: false })}>
            Clear filters
          </button>
        )}
      </div>

      {error && <div className="alert">{error}</div>}

      <div className="board" style={{ '--board-cols': columns.length }}>
        {columns.map((col) => {
          const items = visible.filter((t) => t.status === col.key);
          return (
            <section
              key={col.key}
              className={`column${overCol === col.key ? ' column-over' : ''}`}
              aria-label={`${col.label} column`}
              data-status={col.key}
              onDragOver={(e) => { if (dragging) { e.preventDefault(); setOverCol(col.key); } }}
              onDragLeave={() => setOverCol((c) => (c === col.key ? null : c))}
              onDrop={(e) => drop(e, col.key)}
            >
              <h3 className="column-head">
                {col.label} <span className="count">{items.length}</span>
              </h3>
              <div className="column-body">
                {items.map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    draggable={canMove(t, user, isLeader)}
                    onOpen={onOpen}
                    onDragStart={setDragging}
                    onDragEnd={() => { setDragging(null); setOverCol(null); }}
                  />
                ))}
                {items.length === 0 && <p className="column-empty">{active ? 'No matching tasks' : 'No tasks'}</p>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
