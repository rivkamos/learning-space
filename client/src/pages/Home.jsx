import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { HeroArt } from '../components/Art.jsx';
import { Card, EmptyState, useLoad } from '../components/ui.jsx';
import TodayWidget from '../features/schedule/TodayWidget.jsx';
import DeadlineWidget from '../features/tasks/DeadlineWidget.jsx';

function greeting(hour) {
  if (hour >= 5 && hour < 12) return 'בוקר טוב!';
  if (hour >= 12 && hour < 17) return 'צהריים טובים!';
  if (hour >= 17 && hour < 21) return 'ערב טוב!';
  return 'לילה טוב!';
}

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
      <section className="box hero">
        <div className="hero-txt">
          <p className="hand">{greeting(new Date().getHours())}</p>
          <h1>מסע הלמידה שלך, בקצב שלך</h1>
          <p className="note">// ללמוד · לשתף · להתקדם יחד</p>
          <div className="term">
            <span>~/learning $</span>
            <p>{user.group.name} · {subjects.loading ? 'טוען…' : list.length === 1 ? 'מקצוע אחד' : `${list.length} מקצועות`}<span className="cur" /></p>
          </div>
          <form className="hero-search" onSubmit={search}>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="חיפוש מקצוע…" aria-label="חיפוש מקצוע" />
            <button type="submit" className="btn btn-primary"><ArrowLeft size={16} aria-hidden="true" />חיפוש</button>
          </form>
          {list.length > 0 && (
            <div className="chips">
              <span>קפיצה מהירה:</span>
              {list.slice(0, 4).map((s) => <Link key={s.id} className="chip" to={`/subjects/${s.id}`}>{s.name}</Link>)}
            </div>
          )}
        </div>
        <HeroArt />
      </section>

      <div className="home-grid">
        <DeadlineWidget />
        <TodayWidget />
        <Link to="/chat" className="box promo">
          <span className="hand">לומדות לעומק.<br />מתקדמות יחד.</span>
          <span className="note">// לצ׳אט של הקבוצה ←</span>
        </Link>
        <Card title="המקצועות שלנו" action={<Link to="/subjects">הכול ←</Link>} className="span-3">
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
      </div>
    </>
  );
}
