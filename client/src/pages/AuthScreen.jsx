import { Link } from 'react-router-dom';
import { StairsArt } from '../components/Art.jsx';
import { Brand } from '../components/Layout.jsx';

export default function AuthScreen({ title, children }) {
  return (
    <div className="auth">
      <div className="auth-form">
        <Brand />
        <h1>{title}</h1>
        {children}
        <Link to="/status" className="muted-link">מצב המערכת</Link>
      </div>
      <div className="auth-side">
        <StairsArt />
        <div className="auth-quote"><p>מקום ללמוד.<br />קבוצה לצמוח איתה.</p></div>
      </div>
    </div>
  );
}
