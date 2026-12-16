import { useEffect, useState } from 'react';
import { api } from '../api';

const fmtTime = (iso) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// US15: comments on a task – author and time on each comment, users delete only their own.
export default function CommentsSection({ taskId, user }) {
  const [comments, setComments] = useState(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState(null);

  useEffect(() => {
    let alive = true;
    api.listComments(taskId).then((c) => alive && setComments(c)).catch((e) => alive && setError(e.message));
    return () => { alive = false; };
  }, [taskId]);

  const send = async (e) => {
    e.preventDefault();
    setError('');
    if (!text.trim()) { setError('Comment cannot be empty.'); return; }
    setBusy(true);
    try {
      const c = await api.addComment(taskId, text);
      setComments((prev) => [...(prev || []), c]);
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    setError('');
    try {
      await api.deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err.message);
    }
    setConfirmId(null);
  };

  return (
    <section className="comments" aria-label="Comments">
      <h3>Comments{comments ? ` (${comments.length})` : ''}</h3>
      {comments === null && !error && <p className="muted small">Loading comments…</p>}
      {comments && comments.length === 0 && <p className="muted small">No comments yet.</p>}
      <ul className="comment-list">
        {comments?.map((c) => (
          <li key={c.id} className="comment">
            <div className="comment-head">
              <span className="avatar avatar-sm">{c.author.fullName.charAt(0).toUpperCase()}</span>
              <strong>{c.author.fullName}</strong>
              <span className="muted small">{fmtTime(c.createdAt)}</span>
              {c.author.id === user.id && (
                confirmId === c.id ? (
                  <span className="comment-confirm">
                    <span className="small">Delete?</span>
                    <button type="button" className="link-btn" onClick={() => remove(c.id)}>Yes</button>
                    <button type="button" className="text-btn" onClick={() => setConfirmId(null)}>No</button>
                  </span>
                ) : (
                  <button type="button" className="link-btn" onClick={() => setConfirmId(c.id)} aria-label="Delete comment">Delete</button>
                )
              )}
            </div>
            <p className="comment-body">{c.content}</p>
          </li>
        ))}
      </ul>
      <form className="comment-form" onSubmit={send}>
        <label className="sr-only" htmlFor={`comment-${taskId}`}>Write a comment</label>
        <textarea id={`comment-${taskId}`} rows={2} placeholder="Write a comment…" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
      {error && <div className="alert">{error}</div>}
    </section>
  );
}
