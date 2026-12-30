import { Link } from 'react-router-dom';
import { AuthArt } from '../components/Art.jsx';
import { Brand } from '../components/Layout.jsx';

export default function AuthScreen({ title, children }) {
  return (
    <div className="auth-page">
      <div className="box auth">
        <div className="auth-form">
          <Brand />
          <h1>{title}</h1>
          {children}
          <Link to="/status" className="muted-link">מצב המערכת</Link>
        </div>
        <div className="auth-art">
          <p className="hand">מקום ללמוד.<br />קבוצה לצמוח איתה.</p>
          <AuthArt />
          <p className="note">// מרחב למידה</p>
        </div>
      </div>
    </div>
  );
}
