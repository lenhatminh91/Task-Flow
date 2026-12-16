import { useState } from 'react';

// Shared by "New project" (US05) and "Edit project" (US06).
export default function ProjectForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState({
    name: initial?.name || '',
    description: initial?.description || '',
    startDate: initial?.startDate || '',
    endDate: initial?.endDate || '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return setError('Project name is required.');
    if (form.startDate && form.endDate && form.endDate < form.startDate) {
      return setError('End date cannot be before the start date.');
    }
    setError('');
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label htmlFor="p-name">Project name *</label>
        <input id="p-name" value={form.name} onChange={set('name')} autoFocus />
      </div>
      <div className="field">
        <label htmlFor="p-desc">Description</label>
        <textarea id="p-desc" rows={3} value={form.description} onChange={set('description')} />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="p-start">Start date</label>
          <input id="p-start" type="date" value={form.startDate} onChange={set('startDate')} />
        </div>
        <div className="field">
          <label htmlFor="p-end">End date</label>
          <input id="p-end" type="date" value={form.endDate} onChange={set('endDate')} />
        </div>
      </div>
      {error && <div className="alert">{error}</div>}
      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
