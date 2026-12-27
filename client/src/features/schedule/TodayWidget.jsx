import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { Card, EmptyState, ErrorNote, useLoad } from '../../components/ui.jsx';
import './schedule.css';

export default function TodayWidget() {
  const { data, error } = useLoad(() => api('/schedule'), []);
  const lessons = data?.lessons.filter((l) => l.day === data.today) ?? [];

  return (
    <Card title="השיעורים של היום" action={<Link to="/schedule">למערכת ←</Link>}>
      <ErrorNote error={error} />
      {data && data.today === null && <EmptyState title="שבת שלום" text="המערכת של השבוע החדש תוצג בצאת הכוכבים." />}
      {data && data.today !== null && !lessons.length && <EmptyState title="אין שיעורים היום" />}
      <ul className="list">
        {lessons.map((l) => (
          <li key={l.id}>
            <span className="grow">{l.subjectName}</span>
            <span className="sched-time">{l.start}–{l.end}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
