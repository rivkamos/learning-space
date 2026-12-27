import { useState } from 'react';
import { api } from '../api.js';
import PasswordModal from '../components/PasswordModal.jsx';
import { Button, ErrorNote, Field, Modal, useLoad } from '../components/ui.jsx';

export default function GroupManager({ group, groups, onClose, onChange }) {
  const members = useLoad(() => api(`/admin/groups/${group.id}/members`), [group.id]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState('');
  const [resetting, setResetting] = useState(null);
  const others = groups.filter((g) => g.id !== group.id);

  async function run(action, message) {
    setError(null);
    setNotice('');
    try {
      await action();
      setNotice(message);
      members.reload();
      onChange();
      return true;
    } catch (err) {
      setError(err);
      return false;
    }
  }

  const replaceAdmin = async (e) => {
    e.preventDefault();
    const form = e.target;
    const body = Object.fromEntries(new FormData(form));
    if (await run(() => api(`/admin/groups/${group.id}/admin`, { method: 'POST', body }), 'מנהלת הקבוצה הוחלפה')) form.reset();
  };

  const move = (member, groupId) => {
    const target = others.find((g) => g.id === groupId);
    if (!target || !window.confirm(`להעביר את ${member.email} לקבוצה "${target.name}"?`)) return;
    run(() => api(`/admin/students/${member.id}/move`, { method: 'POST', body: { groupId } }), 'התלמידה הועברה');
  };

  async function remove(e) {
    e.preventDefault();
    const name = e.target.confirmName.value;
    if (await run(() => api(`/admin/groups/${group.id}`, { method: 'DELETE', body: { name } }), '')) onClose();
  }

  // One dialog at a time: the password dialog replaces the group dialog until it closes.
  if (resetting) {
    return (
      <PasswordModal
        path={`/admin/users/${resetting.id}/password`}
        email={resetting.email}
        onClose={() => setResetting(null)}
        onDone={() => { setNotice(`הסיסמה של ${resetting.email} הוחלפה`); setResetting(null); }}
      />
    );
  }

  return (
    <Modal title={`ניהול: ${group.name}`} onClose={onClose}>
      <ErrorNote error={error || members.error} />
      {notice && <p className="success" role="status">{notice}</p>}
      <ul className="list">
        {(members.data ?? []).map((m) => (
          <li key={m.id}>
            <bdi className="grow">{m.email}</bdi>
            {m.role === 'group_admin' ? <span className="tag">מנהלת</span> : others.length > 0 && (
              <select aria-label={`העברת ${m.email}`} value="" onChange={(e) => move(m, e.target.value)}>
                <option value="">העברה אל…</option>
                {others.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            )}
            <Button variant="ghost" small onClick={() => setResetting(m)}>איפוס סיסמה</Button>
          </li>
        ))}
      </ul>
      <h3 className="modal-section">החלפת מנהלת הקבוצה</h3>
      <form onSubmit={replaceAdmin}>
        <Field label="מייל המנהלת החדשה" name="email" type="email" dir="ltr" autoComplete="off" required />
        <Field label="סיסמה (רק לחשבון חדש)" name="password" dir="ltr" autoComplete="off" minLength={8} />
        <Button type="submit">החלפה</Button>
      </form>
      <h3 className="modal-section">מחיקת הקבוצה</h3>
      <p className="muted">כל המקצועות, המטלות, הקישורים, המערכת והצ'אט יימחקו לצמיתות. החשבונות נשארים ללא קבוצה.</p>
      <form onSubmit={remove}>
        <Field label={`לאישור, הקלידי את שם הקבוצה: ${group.name}`} name="confirmName" required />
        <Button type="submit" variant="danger">מחיקת הקבוצה</Button>
      </form>
    </Modal>
  );
}
