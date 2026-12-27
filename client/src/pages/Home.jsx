import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { HeroArt, RibbonArt } from '../components/Art.jsx';
import { Card, EmptyState, useLoad } from '../components/ui.jsx';
import TodayWidget from '../features/schedule/TodayWidget.jsx';
import DeadlineWidget from '../features/tasks/DeadlineWidget.jsx';

export default function Home() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const subjects = useLoad(() => api('/subjects'), []);
  const [query, setQuery] = useState('');
  const list = subjects.data ?? [];

  const search = (e) => {
    e.preventDefault();
    navigate(`/subjects?q=${encodeURIComponent(query)}`);
  };

  return (
    <>
      <section className="hero">
        <div className="hero-art" aria-hidden="true"><HeroArt /></div>
        <div className="hero-body">
          <h1>מסע הלמידה שלך,<br />בקצב שלך</h1>
          <p>ללמוד. לשתף. להתקדם יחד.</p>
          <form className="hero-search" onSubmit={search}>
            <Search size={18} aria-hidden="true" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="חיפוש מקצוע…" aria-label="חיפוש מקצוע" />
            <button type="submit" aria-label="חיפוש"><ArrowLeft size={18} /></button>
          </form>
          {list.length > 0 && (
            <div className="chips">
              <span>המקצועות של {user.group.name}:</span>
              {list.slice(0, 4).map((s) => <Link key={s.id} className="chip" to={`/subjects/${s.id}`}>{s.name}</Link>)}
            </div>
          )}
        </div>
      </section>

      <div className="home-grid">
        <DeadlineWidget />
        <TodayWidget />
        <Card title="המקצועות שלנו" action={<Link to="/subjects">הכול ←</Link>} className="span-2">
          {list.length ? (
            <div className="subject-grid">
              {list.slice(0, 6).map((s, i) => (
                <Link key={s.id} to={`/subjects/${s.id}`} className="subject-tile">
                  <span className={`cover cover-${i % 4}`} />
                  <strong>{s.name}</strong>
                </Link>
              ))}
            </div>
          ) : !subjects.loading && <EmptyState title="עוד אין מקצועות" action={<Link to="/subjects">להוספת מקצוע</Link>} />}
        </Card>
        <Link to="/chat" className="promo">
          <span className="promo-art" aria-hidden="true"><RibbonArt /></span>
          <span className="promo-text">לומדות לעומק.<br />מתקדמות יחד.</span>
        </Link>
      </div>
    </>
  );
}
