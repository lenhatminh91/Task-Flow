import { useState } from 'react';
import Modal from './Modal';
import TaskForm from './TaskForm';
import CommentsSection from './CommentsSection';
import { STATUSES, fmtDate, isOverdue, priorityLabel } from './taskUtils';

// Task details: view, change status, and (Leader) edit or delete.
export default function TaskDetail({ task, user, members, isLeader, canMoveTask, onClose, onUpdate, onStatus, onDelete }) {
  const [mode, setMode] = useState('view');
  const [error, setError] = useState('');
  const overdue = isOverdue(task);

  const changeStatus = async (e) => {
    setError('');
    try {
      await onStatus(task, e.target.value);
    } catch (err) {
      setError(err.message);
    }
  };

  if (mode === 'edit') {
    return (
      <Modal title="Edit task" onClose={onClose}>
        <TaskForm initial={task} members={members} submitLabel="Save changes" onSubmit={async (body) => { await onUpdate(task, body); setMode('view'); }} onCancel={() => setMode('view')} />
      </Modal>
    );
  }

  if (mode === 'delete') {
    return (
      <Modal title="Delete task?" onClose={onClose}>
        <p><strong>{task.title}</strong> will be deleted. This cannot be undone.</p>
        {error && <div className="alert">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn btn-ghost" onClick={() => setMode('view')}>Cancel</button>
          <button type="button" className="btn btn-danger" onClick={async () => { try { await onDelete(task); } catch (err) { setError(err.message); } }}>Delete task</button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={task.title} onClose={onClose}>
      <dl className="detail-list">
        <dt>Status</dt>
        <dd>
          {canMoveTask ? (
            <select aria-label="Status" value={task.status} onChange={changeStatus}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          ) : (
            STATUSES.find((s) => s.key === task.status)?.label
          )}
        </dd>
        <dt>Priority</dt>
        <dd><span className={`prio prio-${task.priority.toLowerCase()}`}>{priorityLabel(task.priority)}</span></dd>
        <dt>Deadline</dt>
        <dd className={overdue ? 'due-overdue' : ''}>{task.dueDate ? `${fmtDate(task.dueDate)}${overdue ? ' (overdue)' : ''}` : 'No deadline'}</dd>
        <dt>Assignee</dt>
        <dd>{task.assignee?.fullName || 'Unassigned'}</dd>
        <dt>Description</dt>
        <dd>{task.description || <span className="muted">No description.</span>}</dd>
      </dl>
      {error && <div className="alert">{error}</div>}
      {isLeader && (
        <div className="form-actions">
          <button type="button" className="btn btn-danger" onClick={() => setMode('delete')}>Delete</button>
          <button type="button" className="btn btn-primary" onClick={() => setMode('edit')}>Edit</button>
        </div>
      )}
      <CommentsSection taskId={task.id} user={user} />
    </Modal>
  );
}
