import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import Login from './pages/Login.jsx';
import Forgot from './pages/Forgot.jsx';
import Account from './pages/Account.jsx';
import NoGroup from './pages/NoGroup.jsx';
import SetPassword from './pages/SetPassword.jsx';
import Status from './pages/Status.jsx';
import Admin from './pages/Admin.jsx';
import Home from './pages/Home.jsx';
import Students from './pages/Students.jsx';
import Subjects from './pages/Subjects.jsx';
import SubjectPage from './pages/SubjectPage.jsx';
import SchedulePage from './features/schedule/SchedulePage.jsx';
import ChatPage from './features/chat/ChatPage.jsx';

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/set-password" element={<SetPassword />} />
      <Route path="/status" element={<Status />} />
      <Route path="/forgot" element={<Forgot />} />
      {user === undefined ? (
        <Route path="*" element={<p className="loading">טוען…</p>} />
      ) : !user ? (
        <Route path="*" element={<Login />} />
      ) : user.role !== 'system_admin' && !user.group ? (
        <Route path="*" element={<NoGroup />} />
      ) : (
        <Route element={<Layout />}>
          <Route path="/account" element={<Account />} />
          {user.role === 'system_admin' ? (
            <>
              <Route path="/admin" element={<Admin />} />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </>
          ) : (
            <>
              <Route index element={<Home />} />
              <Route path="/subjects" element={<Subjects />} />
              <Route path="/subjects/:id" element={<SubjectPage />} />
              <Route path="/schedule" element={<SchedulePage />} />
              <Route path="/chat" element={<ChatPage />} />
              {user.role === 'group_admin' && <Route path="/students" element={<Students />} />}
              <Route path="*" element={<Navigate to="/" replace />} />
            </>
          )}
        </Route>
      )}
    </Routes>
  );
}
