import { useAuth } from '../auth.jsx';
import { Button } from '../components/ui.jsx';
import AuthScreen from './AuthScreen.jsx';

export default function NoGroup() {
  const { logout } = useAuth();
  return (
    <AuthScreen title="אינך משויכת לקבוצה">
      <p>מנהלת קבוצה או מנהלת המערכת יכולות לצרף אותך לקבוצה.</p>
      <Button onClick={logout}>יציאה</Button>
    </AuthScreen>
  );
}
