import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { Card, EmptyState, ErrorNote, useLoad } from '../../components/ui.jsx';
import { DueLabel, useTasksChanged } from './common.jsx';
import './tasks.css';

export default function DeadlineWidget() {
  const { data, error, loading, reload } = useLoad(() => api('/tasks/next'), []);
  useTasksChanged(reload);
  const task = data?.task;

  return (
    <Card title="ההגשה הבאה">
      <ErrorNote error={error} />
      {loading && <p className="muted">טוען…</p>}
      {task && (
        <Link to={`/subjects/${task.subjectId}`} className="task-next">
          <strong className="task-next-title">{task.title}</strong>
          <span>{task.subjectName}</span>
          <DueLabel task={task} />
        </Link>
      )}
      {data && !task && <EmptyState title="אין הגשות קרובות" />}
      {data?.overdueCount > 0 && (
        <p className="task-overdue-note">
          {data.overdueCount === 1 ? 'יש מטלה אחת באיחור' : `יש ${data.overdueCount} מטלות באיחור`}
        </p>
      )}
    </Card>
  );
}
