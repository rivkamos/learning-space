import { useState } from 'react';
import { api } from '../api.js';
import { Avatar, Button, Card, ErrorNote, Field, PageBanner, useLoad } from '../components/ui.jsx';

export default function Students() {
  const { data, error, reload } = useLoad(() => api('/students'), []);
  const [results, setResults] = useState([]);
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);
  const labels = { invited: 'נשלח קישור', resent: 'הקישור נשלח שוב', added: 'נוספה לקבוצה' };

  async function remove(student) {
    if (!window.confirm(`להסיר את ${student.email} מהקבוצה? מה שהוסיפה יישאר.`)) return;
    setFormError(null);
    try {
      await api(`/students/${student.id}`, { method: 'DELETE' });
      setResults([]);
      reload();
    } catch (err) {
      setFormError(err);
    }
  }

  async function invite(emails) {
    setBusy(true);
    setFormError(null);
    try {
      setResults((await api('/students', { method: 'POST', body: { emails } })).results);
      reload();
      return true;
    } catch (err) {
      setFormError(err);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const emails = form.emails.value.split(/[\s,;]+/).filter(Boolean);
    if (await invite(emails)) form.reset();
  }

  return (
    <>
      <PageBanner title="תלמידות" subtitle="הוספת תלמידות לקבוצה ושליחת קישורי הצטרפות" />
      <div className="split">
        <Card title="רשימת הקבוצה">
          <ErrorNote error={error} />
          <ul className="list">
            {(data ?? []).map((s) => (
              <li key={s.id}>
                <Avatar email={s.email} />
                <bdi className="grow">{s.email}</bdi>
                {s.role === 'group_admin' && <span className="tag">מנהלת הקבוצה</span>}
                {!s.joined && (
                  <>
                    <span className="tag sand">טרם הצטרפה</span>
                    <Button variant="ghost" small disabled={busy} onClick={() => invite([s.email])}>שליחה חוזרת</Button>
                  </>
                )}
                {s.role === 'student' && <Button variant="ghost" small onClick={() => remove(s)}>הסרה</Button>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="הוספת תלמידות">
          <form onSubmit={submit}>
            <Field label="כתובות מייל (אחת בשורה)" as="textarea" name="emails" rows={6} dir="ltr" required />
            <ErrorNote error={formError} />
            <Button type="submit" disabled={busy}>{busy ? 'שולחת…' : 'שליחת קישורים'}</Button>
          </form>
          <ul className="list" aria-live="polite">
            {results.map((r, i) => (
              <li key={i}><bdi className="grow">{r.email}</bdi><span className={`tag ${r.status === 'error' ? 'bad' : 'sage'}`}>{r.error ?? labels[r.status]}</span></li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
