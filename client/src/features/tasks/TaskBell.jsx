import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { api } from '../../api.js';
import { EmptyState, ErrorNote, Modal, useLoad } from '../../components/ui.jsx';
import { DoneToggle, DueLabel, useTasksChanged } from './common.jsx';
import './tasks.css';

/** A bell with the number of tasks she has not marked yet; a click lists them. */
export default function TaskBell() {
  const { pathname } = useLocation();
  // Also reloads on every move between pages, so tasks added by others show up.
  const { data, reload } = useLoad(() => api('/tasks/open'), [pathname]);
  const [shown, setShown] = useState(null); // the list as it was when opened; null = closed
  const [error, setError] = useState(null);
  const count = data?.tasks.length ?? 0;

  useTasksChanged(reload);
  useEffect(() => {
    window.addEventListener('focus', reload);
    const timer = setInterval(reload, 60_000);
    return () => {
      window.removeEventListener('focus', reload);
      clearInterval(timer);
    };
  }, [reload]);

  const label = count ? `מטלות פתוחות: ${count}` : 'אין מטלות פתוחות';
  const close = () => { setShown(null); setError(null); };
  const mark = (id, done) => setShown((current) => current.map((t) => (t.id === id ? { ...t, done } : t)));

  return (
    <>
      <button type="button" className="task-bell" aria-label={label} title={label} onClick={() => setShown(data?.tasks ?? [])}>
        <Bell size={20} aria-hidden="true" />
        {count > 0 && <span className="task-bell-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
      </button>
      {shown && (
        <Modal title="מטלות פתוחות" onClose={close}>
          <ErrorNote error={error} />
          {!shown.length && <EmptyState title="אין מטלות פתוחות" />}
          <ul className="list">
            {shown.map((task) => (
              <li key={task.id} className={`task-row ${task.done ? 'task-done' : ''}`}>
                <DoneToggle task={task} onChange={(done) => mark(task.id, done)} onError={setError} />
                <div className="grow">
                  <strong className="task-title">{task.title}</strong>
                  <p><Link to={`/subjects/${task.subjectId}`} onClick={close}>{task.subjectName}</Link></p>
                  <DueLabel task={task} />
                </div>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}
