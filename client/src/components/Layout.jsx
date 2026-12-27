import { Link, NavLink, Outlet } from 'react-router-dom';
import { BookOpen, CalendarDays, House, LogOut, MessagesSquare, Users, Building2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { Avatar } from './ui.jsx';
import TaskBell from '../features/tasks/TaskBell.jsx';
import UpcomingPopup from '../features/tasks/UpcomingPopup.jsx';

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 3l9 9-9 9-9-9Z" fill="none" stroke="#fff" strokeWidth="2" /><circle cx="12" cy="12" r="2.6" fill="#fff" /></svg>
      </span>
      מרחב למידה
    </span>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const groupLinks = user.group
    ? [
        { to: '/', label: 'בית', icon: House },
        { to: '/subjects', label: 'מקצועות', icon: BookOpen },
        { to: '/schedule', label: 'מערכת שעות', icon: CalendarDays },
        { to: '/chat', label: 'צ׳אט', icon: MessagesSquare },
        ...(user.role === 'group_admin' ? [{ to: '/students', label: 'תלמידות', icon: Users }] : []),
      ]
    : [];
  const links = [...groupLinks, ...(user.isSystemAdmin ? [{ to: '/admin', label: 'קבוצות', icon: Building2 }] : [])];
  return (
    <div className="shell">
      <nav className="rail" aria-label="ניווט מהיר">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} aria-label={label} title={label}><Icon size={20} /></NavLink>
        ))}
        <button type="button" className="rail-exit" onClick={logout} aria-label="יציאה" title="יציאה"><LogOut size={20} /></button>
      </nav>
      <div className="main">
        <header className="topbar">
          <Brand />
          <nav className="topnav" aria-label="ניווט ראשי">
            {links.map(({ to, label }) => <NavLink key={to} to={to} end={to === '/'}>{label}</NavLink>)}
          </nav>
          <div className="who">
            {user.group && <span className="group-pill">{user.group.name}</span>}
            {user.group && <TaskBell />}
            <Link to="/account" title={`החשבון שלי: ${user.email}`} aria-label="החשבון שלי"><Avatar email={user.email} /></Link>
          </div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
      {user.group && <UpcomingPopup />}
    </div>
  );
}
