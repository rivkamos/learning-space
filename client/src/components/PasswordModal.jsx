import { useState } from 'react';
import { api } from '../api.js';
import { Button, ErrorNote, Field, Modal } from './ui.jsx';

/** Whoever manages a user chooses a new password for her and tells it to her. */
export default function PasswordModal({ path, email, onClose, onDone }) {
  const [error, setError] = useState(null);

  async function submit(e) {
    e.preventDefault();
    try {
      await api(path, { method: 'POST', body: { password: e.target.password.value } });
      onDone();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <Modal title="סיסמה חדשה" onClose={onClose}>
      <form onSubmit={submit}>
        <p><bdi>{email}</bdi></p>
        <Field label="סיסמה (8 תווים לפחות)" name="password" dir="ltr" autoComplete="off" minLength={8} required autoFocus />
        <ErrorNote error={error} />
        <Button type="submit">שמירה</Button>
      </form>
    </Modal>
  );
}
