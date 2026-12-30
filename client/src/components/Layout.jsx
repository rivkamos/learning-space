import { NavLink, Outlet } from 'react-router-dom';
import { BookOpen, CalendarDays, House, LogOut, MessagesSquare, Users, Building2 } from 'lucide-react';
import { useAuth } from '../auth.jsx';
import { Avatar } from './ui.jsx';
import { BrandMark } from './Art.jsx';
import TaskBell from '../features/tasks/TaskBell.jsx';
import UpcomingPopup from '../features/tasks/UpcomingPopup.jsx';

export function Brand() {
  return (
    <span className="brand">
      <BrandMark />
      <span><b>מרחב למידה</b><i>// ללמוד · לשתף · להתקדם</i></span>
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
      <header className="side">
        <Brand />
        <nav aria-label="ניווט ראשי">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className="nav">
              <span className="nav-icon" aria-hidden="true"><Icon size={18} /></span>
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          {user.group && <p className="note">// הקבוצה<br />{user.group.name}</p>}
          <div className="side-tools">
            <NavLink to="/account" className="me" title={`החשבון שלי: ${user.email}`} aria-label="החשבון שלי">
              <Avatar email={user.email} />
              <bdi>{user.email}</bdi>
            </NavLink>
            {user.group && <TaskBell />}
          </div>
          <button type="button" className="btn" onClick={logout}><LogOut size={16} aria-hidden="true" />יציאה</button>
        </div>
      </header>
      <main className="content"><Outlet /></main>
      {user.group && <UpcomingPopup />}
    </div>
  );
}
