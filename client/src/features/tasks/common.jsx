import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { api } from '../../api.js';

const CHANGED = 'tasks-changed';

export const notifyTasksChanged = () => window.dispatchEvent(new Event(CHANGED));

/** Reloads a list when a V is changed elsewhere (the popup sits above the home card and the subject page). */
export function useTasksChanged(reload) {
  useEffect(() => {
    window.addEventListener(CHANGED, reload);
    return () => window.removeEventListener(CHANGED, reload);
  }, [reload]);
}

export function formatDate(dueDate) {
  return new Date(`${dueDate}T00:00:00Z`).toLocaleDateString('he-IL', {
    timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export function DueLabel({ task }) {
  const soon = ['היום', 'מחר'][task.daysLeft];
  return (
    <span className="muted">
      להגשה: {formatDate(task.dueDate)}
      {soon && !task.done && <span className="tag sand task-tag">{soon}</span>}
      {task.overdue && !task.done && <span className="tag bad task-tag">באיחור</span>}
    </span>
  );
}

/** The personal V. onChange gets the new value once the server has saved it. */
export function DoneToggle({ task, onChange, onError }) {
  const [busy, setBusy] = useState(false);
  const label = `${task.done ? 'ביטול הסימון' : 'סימון שבוצעה'}: ${task.title}`;

  async function toggle() {
    setBusy(true);
    try {
      await api(`/tasks/${task.id}/done`, { method: task.done ? 'DELETE' : 'PUT' });
      onChange(!task.done);
      notifyTasksChanged();
    } catch (err) {
      onError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="task-check" aria-pressed={task.done} aria-label={label} title={label} disabled={busy} onClick={toggle}>
      {task.done && <Check size={16} aria-hidden="true" />}
    </button>
  );
}
