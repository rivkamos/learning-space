import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Button, ErrorNote, Field } from '../components/ui.jsx';
import AuthScreen from './AuthScreen.jsx';

export default function SetPassword() {
  const { setPassword } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('access_token'));
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    const { password, again } = Object.fromEntries(new FormData(e.target));
    if (password !== again) return setError(new Error('שתי הסיסמאות לא זהות'));
    try {
      await setPassword(token, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(err);
    }
  }

  return (
    <AuthScreen title="בחירת סיסמה">
      {token ? (
        <form onSubmit={submit}>
          <Field label="סיסמה (8 תווים לפחות)" name="password" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
          <Field label="שוב, לאימות" name="again" type="password" dir="ltr" autoComplete="new-password" minLength={8} required />
          <ErrorNote error={error} />
          <Button type="submit">שמירה וכניסה</Button>
        </form>
      ) : (
        <p>הקישור לא תקין. אפשר לבקש ממנהלת הקבוצה לשלוח אותו שוב.</p>
      )}
    </AuthScreen>
  );
}
