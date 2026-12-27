import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { Card, useLoad } from '../components/ui.jsx';

export default function Status() {
  const { data, loading } = useLoad(() => api('/health'), []);
  const line = (label, ok) => (
    <p className="status-line"><span className={`dot ${ok ? 'ok' : 'bad'}`} />{label}: {loading ? 'בודק…' : ok ? 'זמין' : 'לא זמין'}</p>
  );
  return (
    <div className="status-page">
      <Card title="מצב המערכת">
        {line('שרת', data?.server === 'ok')}
        {line('מסד נתונים', data?.database === 'ok')}
        <Link to="/">חזרה לאתר</Link>
      </Card>
    </div>
  );
}
