import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorNote, PageBanner, Tabs, useLoad } from '../components/ui.jsx';
import SubjectTasks from '../features/tasks/SubjectTasks.jsx';
import SubjectLinks from '../features/links/SubjectLinks.jsx';

export default function SubjectPage() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'links' ? 'links' : 'tasks';
  const { data: subject, error } = useLoad(() => api(`/subjects/${id}`), [id]);

  if (error) return <><ErrorNote error={error} /><Link to="/subjects">חזרה למקצועות</Link></>;
  if (!subject) return <p className="loading">טוען…</p>;
  return (
    <>
      <PageBanner title={subject.name} subtitle="מטלות וחומרים" />
      <Tabs value={tab} onChange={(value) => setParams({ tab: value }, { replace: true })} tabs={[{ value: 'tasks', label: 'מטלות' }, { value: 'links', label: 'חומרים וקישורים' }]} />
      {tab === 'tasks' ? <SubjectTasks key={id} subjectId={id} /> : <SubjectLinks key={id} subjectId={id} />}
    </>
  );
}
