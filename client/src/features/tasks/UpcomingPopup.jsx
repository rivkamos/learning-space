import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Button, ErrorNote, Modal } from '../../components/ui.jsx';
import { DoneToggle, DueLabel } from './common.jsx';
import './tasks.css';

/** Opens once, right after sign-in, and only if there is something to show. */
export default function UpcomingPopup() {
  const { justLoggedIn, clearJustLoggedIn } = useAuth();
  const [tasks, setTasks] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!justLoggedIn) return undefined;
    let live = true;
    api('/tasks/upcoming').then(
      (data) => {
        if (!live) return;
        if (data.tasks.length) setTasks(data.tasks);
        else clearJustLoggedIn();
      },
      // The popup is a convenience: if it cannot load, the site is still usable.
      () => live && clearJustLoggedIn(),
    );
    return () => { live = false; };
  }, [justLoggedIn, clearJustLoggedIn]);

  const close = useCallback(() => {
    setTasks(null);
    clearJustLoggedIn();
  }, [clearJustLoggedIn]);

  if (!justLoggedIn || !tasks) return null;

  // A marked task stays in the open window with its V, so the mark can be undone.
  const mark = (id, done) => {
    setError(null);
    setTasks((current) => current.map((t) => (t.id === id ? { ...t, done } : t)));
  };

  return (
    <Modal title="המטלות הקרובות" onClose={close}>
      <ErrorNote error={error} />
      <ul className="list">
        {tasks.map((task) => (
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
      <Button className="task-popup-close" onClick={close}>המשך לאתר</Button>
    </Modal>
  );
}
