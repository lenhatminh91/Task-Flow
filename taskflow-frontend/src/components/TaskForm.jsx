import { useState } from 'react';
import { PRIORITIES, todayISO } from './taskUtils';

// US09 create · US10 assign · US11 deadline and priority
export default function TaskForm({ initial, members, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    title: initial?.title || '',
    description: initial?.description || '',
    assigneeId: initial?.assignee?.id ? String(initial.assignee.id) : '',
    dueDate: initial?.dueDate || '',
    priority: initial?.priority || 'MEDIUM',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) return setError('Task title is required.');
    if (form.dueDate && form.dueDate < todayISO() && form.dueDate !== initial?.dueDate) {
      return setError('The deadline cannot be in the past.');
    }
    setError('');
    setSaving(true);
    try {
      await onSubmit({ ...form, assigneeId: form.assigneeId ? Number(form.assigneeId) : null, dueDate: form.dueDate || null });
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="t-title">Title *</label>
        <input id="t-title" value={form.title} onChange={set('title')} autoFocus />
      </div>
      <div className="field">
        <label htmlFor="t-desc">Description</label>
        <textarea id="t-desc" rows={3} value={form.description} onChange={set('description')} />
      </div>
      <div className="field">
        <label htmlFor="t-assignee">Assignee</label>
        <select id="t-assignee" value={form.assigneeId} onChange={set('assigneeId')}>
          <option value="">Unassigned</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>{m.fullName}</option>
          ))}
        </select>
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="t-due">Deadline</label>
          <input id="t-due" type="date" min={todayISO()} value={form.dueDate} onChange={set('dueDate')} />
        </div>
        <div className="field">
          <label htmlFor="t-priority">Priority</label>
          <select id="t-priority" value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p.key} value={p.key}>{p.label}</option>
            ))}
          </select>
        </div>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
