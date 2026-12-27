import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import GroupManager from './GroupManager.jsx';
import { Button, Card, EmptyState, ErrorNote, Field, PageBanner, useLoad } from '../components/ui.jsx';

export default function Admin() {
  const { data, error, loading, reload } = useLoad(() => api('/admin/groups'), []);
  const [formError, setFormError] = useState(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [managed, setManaged] = useState(null);
  // Her own role can change here, so the menu is refreshed too.
  const { reload: reloadUser } = useAuth();

  async function run(action, message, form) {
    setBusy(true);
    setFormError(null);
    setNotice('');
    try {
      const result = await action();
      setNotice(typeof message === 'function' ? message(result) : message);
      reloadUser();
      form?.reset();
      reload();
    } catch (err) {
      setFormError(err);
    } finally {
      setBusy(false);
    }
  }

  const submit = (e) => {
    e.preventDefault();
    const form = e.target;
    const body = Object.fromEntries(new FormData(form));
    run(() => api('/admin/groups', { method: 'POST', body }), (group) => (group.status === 'added' ? 'הקבוצה נפתחה' : 'הקבוצה נפתחה והקישור נשלח'), form);
  };

  return (
    <>
      <PageBanner title="קבוצות" subtitle="פתיחת קבוצות ומינוי מנהלות קבוצה" />
      <div className="split">
        <Card title="כל הקבוצות">
          <ErrorNote error={error} />
          {!loading && !data?.length && <EmptyState title="עוד אין קבוצות" />}
          <ul className="list">
            {(data ?? []).map((g) => (
              <li key={g.id}>
                <span className="grow"><strong>{g.name}</strong><br /><bdi className="muted">{g.adminEmail}</bdi></span>
                {g.joined ? <span className="tag sage">פעילה</span> : (
                  <>
                    <span className="tag sand">טרם הצטרפה</span>
                    <Button variant="ghost" small disabled={busy} onClick={() => run(() => api(`/admin/groups/${g.id}/resend`, { method: 'POST' }), 'הקישור נשלח שוב')}>שליחה חוזרת</Button>
                  </>
                )}
                <Button variant="ghost" small onClick={() => setManaged(g)}>ניהול</Button>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="קבוצה חדשה">
          <form onSubmit={submit}>
            <Field label="שם הקבוצה" name="name" maxLength={80} required />
            <Field label="מייל מנהלת הקבוצה" name="adminEmail" type="email" dir="ltr" required />
            <ErrorNote error={formError} />
            <Button type="submit" disabled={busy}>{busy ? 'פותחת…' : 'פתיחת קבוצה'}</Button>
            {notice && <p className="success" role="status">{notice}</p>}
          </form>
        </Card>
      </div>
      {managed && <GroupManager group={managed} groups={data ?? []} onClose={() => setManaged(null)} onChange={() => { reload(); reloadUser(); }} />}
    </>
  );
}
