import { useState } from 'react';
import { ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { Button, Card, EmptyState, ErrorNote, Field, IconButton, Modal, useLoad } from '../../components/ui.jsx';
import './links.css';

const host = (url) => new URL(url).hostname;

export default function SubjectLinks({ subjectId }) {
  const { user } = useAuth();
  const { data, error, loading, reload } = useLoad(() => api(`/links?subjectId=${encodeURIComponent(subjectId)}`), [subjectId]);
  const [editing, setEditing] = useState(null); // {} = new link
  const [formError, setFormError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const close = () => { setEditing(null); setFormError(null); };

  async function save(e) {
    e.preventDefault();
    const body = { ...Object.fromEntries(new FormData(e.target)), subjectId };
    setBusy(true);
    setFormError(null);
    try {
      await api(editing.id ? `/links/${editing.id}` : '/links', { method: editing.id ? 'PATCH' : 'POST', body });
      close();
      reload();
    } catch (err) {
      setFormError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(link) {
    if (!window.confirm(`למחוק את הקישור "${link.title}"?`)) return;
    setActionError(null);
    try {
      await api(`/links/${link.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setActionError(err);
    }
  }

  return (
    <Card title="חומרים וקישורים" action={<Button variant="blue" small onClick={() => setEditing({})}><Plus size={14} />קישור חדש</Button>}>
      <ErrorNote error={error || actionError} />
      {loading && <p className="loading">טוען…</p>}
      {data && !data.length && <EmptyState title="עוד אין קישורים" text="הקישור הראשון שתוסיפי יופיע לכל הקבוצה." />}
      <ul className="list">
        {(data ?? []).map((link) => (
          <li key={link.id}>
            <span className="links-icon" aria-hidden="true"><ExternalLink size={18} /></span>
            <div className="grow">
              <a className="links-title" href={link.url} target="_blank" rel="noopener noreferrer">{link.title}</a>
              <bdi className="links-host muted" dir="ltr">{host(link.url)}</bdi>
            </div>
            {(link.createdBy === user.id || user.role === 'group_admin') && (
              <>
                <IconButton label={`עריכת ${link.title}`} onClick={() => setEditing(link)}><Pencil size={16} /></IconButton>
                <IconButton label={`מחיקת ${link.title}`} onClick={() => remove(link)}><Trash2 size={16} /></IconButton>
              </>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <Modal title={editing.id ? 'עריכת קישור' : 'קישור חדש'} onClose={close}>
          <form onSubmit={save}>
            <Field label="כותרת" name="title" defaultValue={editing.title} maxLength={120} required autoFocus />
            <Field label="כתובת" name="url" type="url" defaultValue={editing.url} placeholder="https://" dir="ltr" required />
            <ErrorNote error={formError} />
            <Button type="submit" disabled={busy}>שמירה</Button>
          </form>
        </Modal>
      )}
    </Card>
  );
}
