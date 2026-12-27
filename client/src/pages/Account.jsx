import { useState } from 'react';
import { api, session } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Button, Card, ErrorNote, Field, PageBanner } from '../components/ui.jsx';

export default function Account() {
  const { user, logout } = useAuth();
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const { current, next, again } = Object.fromEntries(new FormData(form));
    setDone(false);
    if (next !== again) return setError(new Error('שתי הסיסמאות החדשות לא זהות'));
    try {
      session.set(await api('/auth/password', { method: 'POST', body: { current, next } }));
      setError(null);
      setDone(true);
      form.reset();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <PageBanner title="החשבון שלי" subtitle={<bdi>{user.email}</bdi>} actions={<Button variant="ghost" className="on-dark" onClick={logout}>יציאה</Button>} />
      <Card title="שינוי סיסמה" className="narrow">
        <form onSubmit={submit}>
          <Field label="הסיסמה הנוכחית" name="current" type="password" dir="ltr" autoComplete="current-password" required />
          <Field label="סיסמה חדשה (8 תווים לפחות)" name="next" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
          <Field label="שוב, לאימות" name="again" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
          <ErrorNote error={error} />
          {done && <p className="success" role="status">הסיסמה שונתה</p>}
          <Button type="submit">שמירה</Button>
        </form>
      </Card>
    </>
  );
}
