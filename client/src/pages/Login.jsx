import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Button, ErrorNote, Field } from '../components/ui.jsx';
import AuthScreen from './AuthScreen.jsx';

export default function Login() {
  const { login } = useAuth();
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(e.target));
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <AuthScreen title="כניסה">
      <form onSubmit={submit}>
        <Field label="מייל" name="email" type="email" dir="ltr" autoComplete="username" required />
        <Field label="סיסמה" name="password" type="password" dir="ltr" autoComplete="current-password" required />
        <ErrorNote error={error} />
        <Button type="submit" disabled={busy}>{busy ? 'מתחברת…' : 'כניסה'}</Button>
      </form>
      <Link to="/forgot" className="muted-link">שכחתי סיסמה</Link>
    </AuthScreen>
  );
}
