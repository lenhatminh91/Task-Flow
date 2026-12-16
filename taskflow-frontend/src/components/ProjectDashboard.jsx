import { useEffect, useState } from 'react';
import { api } from '../api';
import { STATUSES, fmtDate } from './taskUtils';

// US18 completion and tasks per status, US19 overdue tasks, US20 workload per member.
export default function ProjectDashboard({ projectId, version, onOpenTask }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    api.getProjectStats(projectId).then((s) => alive && setStats(s)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [projectId, version]);

  if (error) return <div className="alert">{error}</div>;
  if (!stats) return <p className="muted">Loading dashboard…</p>;

  const maxStatus = Math.max(1, ...Object.values(stats.byStatus));
  const maxLoad = Math.max(1, ...stats.workload.map((w) => w.open + w.done));

  return (
    <div className="dash">
      <section className="panel dash-card">
        <h2>Project completion</h2>
        <div className="dash-big">{stats.completion}%</div>
        <div className="progress" role="progressbar" aria-valuenow={stats.completion} aria-valuemin={0} aria-valuemax={100} aria-label="Project completion">
          <div className="progress-bar" style={{ width: `${stats.completion}%` }} />
        </div>
        <p className="muted small">{stats.byStatus.DONE} of {stats.total} tasks done</p>
      </section>

      <section className="panel dash-card">
        <h2>Tasks per status</h2>
        <ul className="bars" aria-label="Tasks per status">
          {STATUSES.map((s) => (
            <li key={s.key} className="bar-row">
              <span className="bar-label">{s.label}</span>
              <span className="bar-track"><span className={`bar-fill fill-${s.key.toLowerCase()}`} style={{ width: `${(stats.byStatus[s.key] / maxStatus) * 100}%` }} /></span>
              <span className="bar-value" data-status={s.key}>{stats.byStatus[s.key]}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel dash-wide">
        <h2>Overdue tasks ({stats.overdue.length})</h2>
        {stats.overdue.length === 0 ? (
          <p className="muted">No overdue tasks.</p>
        ) : (
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Task</th><th>Assignee</th><th>Deadline</th><th>Days overdue</th></tr></thead>
            <tbody>
              {stats.overdue.map((t) => (
                <tr key={t.id}>
                  <td><button type="button" className="text-btn" onClick={() => onOpenTask(t.id)}>{t.title}</button></td>
                  <td>{t.assignee?.fullName || 'Unassigned'}</td>
                  <td className="due-overdue">{fmtDate(t.dueDate)}</td>
                  <td>{t.daysOverdue}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>

      <section className="panel dash-wide">
        <h2>Workload per member</h2>
        <div className="table-wrap"><table className="data-table workload">
          <thead><tr><th>Member</th><th>In progress</th><th>Done</th><th aria-hidden="true" /></tr></thead>
          <tbody>
            {stats.workload.map((w) => (
              <tr key={w.member.id}>
                <td>{w.member.fullName}</td>
                <td>{w.open}</td>
                <td>{w.done}</td>
                <td className="load-cell" aria-hidden="true">
                  <span className="load-bar">
                    <span className="load-open" style={{ width: `${(w.open / maxLoad) * 100}%` }} />
                    <span className="load-done" style={{ width: `${(w.done / maxLoad) * 100}%` }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="muted small">"In progress" counts tasks in To Do and In Progress. {stats.unassigned > 0 && `${stats.unassigned} unassigned task(s) are not counted.`}</p>
      </section>
    </div>
  );
}
