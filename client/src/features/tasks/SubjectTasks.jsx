import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Button, Card, EmptyState, ErrorNote, Field, IconButton, Modal, useLoad } from '../../components/ui.jsx';
import { DoneToggle, DueLabel, notifyTasksChanged, useTasksChanged } from './common.jsx';
import './tasks.css';

export default function SubjectTasks({ subjectId }) {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api(`/tasks?subjectId=${subjectId}`), [subjectId]);
  useTasksChanged(reload);
  const [editing, setEditing] = useState(null); // {} = new task
  const [formError, setFormError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const list = data ?? [];
  const close = () => { setEditing(null); setFormError(null); };

  async function save(e) {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), subjectId };
    setBusy(true);
    setFormError(null);
    try {
      await api(editing.id ? `/tasks/${editing.id}` : '/tasks', { method: editing.id ? 'PATCH' : 'POST', body });
      close();
      notifyTasksChanged();
    } catch (err) {
      setFormError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(task) {
    if (!window.confirm(`למחוק את המטלה "${task.title}"?`)) return;
    setActionError(null);
    try {
      await api(`/tasks/${task.id}`, { method: 'DELETE' });
      notifyTasksChanged();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <Card title="מטלות" action={<Button variant="blue" small onClick={() => setEditing({})}><Plus size={14} />מטלה חדשה</Button>}>
      <ErrorNote error={error || actionError} />
      {!loading && !error && !list.length && <EmptyState title="עוד אין מטלות" text="המטלה הראשונה שתוסיפי תופיע לכל הקבוצה." />}
      <ul className="list">
        {list.map((task) => (
          <li key={task.id} className={`task-row ${task.done ? 'task-done' : ''}`}>
            <DoneToggle task={task} onChange={() => setActionError(null)} onError={setActionError} />
            <div className="grow">
              <strong className="task-title">{task.title}</strong>
              {task.description && <p className="task-description">{task.description}</p>}
              <DueLabel task={task} />
            </div>
            {(task.createdBy === user.id || user.role === 'group_admin') && (
              <>
                <IconButton label={`עריכה: ${task.title}`} onClick={() => setEditing(task)}><Pencil size={15} /></IconButton>
                <IconButton label={`מחיקה: ${task.title}`} onClick={() => remove(task)}><Trash2 size={15} /></IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <Modal title={editing.id ? 'עריכת מטלה' : 'מטלה חדשה'} onClose={close}>
          <form onSubmit={save}>
            <Field label="כותרת" name="title" defaultValue={editing.title} maxLength={120} autoFocus required />
            <Field label="הסבר" as="textarea" name="description" defaultValue={editing.description} maxLength={2000} rows={5} />
            <Field label="תאריך הגשה" name="dueDate" type="date" defaultValue={editing.dueDate} min="2000-01-01" max="2099-12-31" required />
            <ErrorNote error={formError} />
            <Button type="submit" disabled={busy}>{busy ? 'שומרת…' : 'שמירה'}</Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
