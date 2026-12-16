import { fmtDate, isDueToday, isOverdue, priorityLabel } from './taskUtils';

// US13: a card shows title, assignee, deadline and priority.
export default function TaskCard({ task, draggable, onOpen, onDragStart, onDragEnd }) {
  const overdue = isOverdue(task);
  const dueToday = isDueToday(task);
  return (
    <article
      className={`task-card${overdue ? ' task-overdue' : ''}${dueToday ? ' task-due-today' : ''}${draggable ? ' task-draggable' : ''}`}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', String(task.id));
        e.dataTransfer.effectAllowed = 'move';
        onDragStart?.(task);
      }}
      onDragEnd={onDragEnd}
      data-task-id={task.id}
    >
      <button type="button" className="task-title" onClick={() => onOpen(task)}>
        {task.title}
      </button>
      <div className="task-meta">
        <span className={`prio prio-${task.priority.toLowerCase()}`}>{priorityLabel(task.priority)}</span>
        <span className={overdue ? 'due due-overdue' : dueToday ? 'due due-today' : 'due'}>
          {task.dueDate ? (overdue ? `Overdue · ${fmtDate(task.dueDate)}` : dueToday ? 'Due today' : `Due ${fmtDate(task.dueDate)}`) : 'No deadline'}
        </span>
        <span className="avatar avatar-sm" title={task.assignee?.fullName || 'Unassigned'} aria-label={task.assignee ? `Assigned to ${task.assignee.fullName}` : 'Unassigned'}>
          {task.assignee ? task.assignee.fullName.charAt(0).toUpperCase() : '?'}
        </span>
      </div>
    </article>
  );
}
