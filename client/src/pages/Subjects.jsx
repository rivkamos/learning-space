import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Button, EmptyState, ErrorNote, Field, IconButton, Modal, PageBanner, useLoad } from '../components/ui.jsx';

export default function Subjects() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api('/subjects'), []);
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState(null); // {} = new subject
  const [formError, setFormError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const query = params.get('q') ?? '';
  const list = (data ?? []).filter((s) => s.name.includes(query.trim()));
  const close = () => { setEditing(null); setFormError(null); };

  async function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    try {
      await api(editing.id ? `/subjects/${editing.id}` : '/subjects', { method: editing.id ? 'PATCH' : 'POST', body });
      close();
      reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function remove(subject) {
    if (!window.confirm(`למחוק את המקצוע "${subject.name}"?`)) return;
    setActionError(null);
    try {
      await api(`/subjects/${subject.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <>
      <PageBanner title="מקצועות" subtitle="כל מה שהקבוצה לומדת, במקום אחד" actions={<Button variant="blue" onClick={() => setEditing({})}><Plus size={16} />מקצוע חדש</Button>} />
      <input className="search" value={query} onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} placeholder="חיפוש…" aria-label="חיפוש מקצוע" />
      <ErrorNote error={error || actionError} />
      {!loading && !list.length && <EmptyState title={query ? 'לא נמצא מקצוע כזה' : 'עוד אין מקצועות'} text={query ? '' : 'המקצוע הראשון שתוסיפי יופיע לכל הקבוצה.'} />}
      <div className="subject-grid large">
        {list.map((s, i) => (
          <article key={s.id} className="subject-tile">
            <Link to={`/subjects/${s.id}`}>
              <span className={`cover cover-${i % 4}`} />
              <strong>{s.name}</strong>
            </Link>
            {(s.createdBy === user.id || user.role === 'group_admin') && (
              <div className="tile-actions">
                <IconButton label={`שינוי שם: ${s.name}`} onClick={() => setEditing(s)}><Pencil size={15} /></IconButton>
                <IconButton label={`מחיקה: ${s.name}`} onClick={() => remove(s)}><Trash2 size={15} /></IconButton>
              </div>
            )}
          </article>
        ))}
      </div>
      {editing && (
        <Modal title={editing.id ? 'שינוי שם' : 'מקצוע חדש'} onClose={close}>
          <form onSubmit={save}>
            <Field label="שם המקצוע" name="name" defaultValue={editing.name} maxLength={80} autoFocus required />
            <ErrorNote error={formError} />
            <Button type="submit">שמירה</Button>
          </form>
        </Modal>
      )}
    </>
  );
}
