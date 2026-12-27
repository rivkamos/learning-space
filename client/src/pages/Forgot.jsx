import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Button, ErrorNote, Field } from '../components/ui.jsx';
import AuthScreen from './AuthScreen.jsx';

export default function Forgot() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    try {
      await api('/auth/forgot', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
      setSent(true);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <AuthScreen title="שחזור סיסמה">
      {sent ? <p role="status">אם הכתובת רשומה אצלנו, נשלח אליה קישור לבחירת סיסמה חדשה.</p> : (
        <form onSubmit={submit}>
          <Field label="מייל" name="email" type="email" dir="ltr" autoComplete="username" required />
          <ErrorNote error={error} />
          <Button type="submit">שליחת קישור</Button>
        </form>
      )}
      <Link to="/" className="muted-link">חזרה לכניסה</Link>
    </AuthScreen>
  );
}
