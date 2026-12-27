import { useState } from 'react';
import { api } from '../api.js';
import PasswordModal from '../components/PasswordModal.jsx';
import { Avatar, Button, Card, ErrorNote, Field, PageBanner, useLoad } from '../components/ui.jsx';

export default function Students() {
  const { data, error, reload } = useLoad(() => api('/students'), []);
  const [formError, setFormError] = useState(null);
  const [notice, setNotice] = useState('');
  const [resetting, setResetting] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const body = Object.fromEntries(new FormData(form));
    setBusy(true);
    setFormError(null);
    setNotice('');
    try {
      const added = await api('/students', { method: 'POST', body });
      setNotice(added.status === 'created' ? `${added.email} נוספה. מסרי לה את הסיסמה.` : `${added.email} נוספה, עם הסיסמה הקודמת שלה.`);
      form.reset();
      reload();
    } catch (err) {
      setFormError(err);
    } finally {
      setBusy(false);
    }
  }

  async function remove(student) {
    if (!window.confirm(`להסיר את ${student.email} מהקבוצה? מה שהוסיפה יישאר.`)) return;
    setFormError(null);
    setNotice('');
    try {
      await api(`/students/${student.id}`, { method: 'DELETE' });
      reload();
    } catch (err) {
      setFormError(err);
    }
  }

  return (
    <>
      <PageBanner title="תלמידות" subtitle="הוספת תלמידות לקבוצה" />
      <div className="split">
        <Card title="רשימת הקבוצה">
          <ErrorNote error={error} />
          <ul className="list">
            {(data ?? []).map((s) => (
              <li key={s.id}>
                <Avatar email={s.email} />
                <bdi className="grow">{s.email}</bdi>
                {s.role === 'group_admin' ? <span className="tag">מנהלת הקבוצה</span> : (
                  <>
                    <Button variant="ghost" small onClick={() => setResetting(s)}>איפוס סיסמה</Button>
                    <Button variant="ghost" small onClick={() => remove(s)}>הסרה</Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="הוספת תלמידה">
          <form onSubmit={submit}>
            <Field label="מייל" name="email" type="email" dir="ltr" autoComplete="off" required />
            <Field label="סיסמה (8 תווים לפחות)" name="password" dir="ltr" autoComplete="off" minLength={8} required />
            <ErrorNote error={formError} />
            <Button type="submit" disabled={busy}>{busy ? 'מוסיפה…' : 'הוספה'}</Button>
            {notice && <p className="success" role="status">{notice}</p>}
          </form>
        </Card>
      </div>
      {resetting && (
        <PasswordModal
          path={`/students/${resetting.id}/password`}
          email={resetting.email}
          onClose={() => setResetting(null)}
          onDone={() => { setNotice(`הסיסמה של ${resetting.email} הוחלפה`); setResetting(null); }}
        />
      )}
    </>
  );
}
