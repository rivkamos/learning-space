import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import * as v from '../lib/validate.js';

export default ({ db, auth, requireUser }) => {
  const router = Router();

  router.post('/login', async (req, res) => {
    res.json(await auth.login(v.email(req.body.email), String(req.body.password ?? '')));
  });

  router.post('/refresh', async (req, res) => {
    res.json(await auth.refresh(String(req.body.refreshToken ?? '')));
  });

  // Opened from the emailed link: the link's token allows choosing a password.
  router.post('/set-password', async (req, res) => {
    const session = await auth.verify(String(req.body.token ?? ''));
    if (session?.method !== 'invite') throw new HttpError(401, 'הקישור לא תקין או שפג תוקפו');
    const password = v.password(req.body.password);
    await auth.setPassword(session.userId, password);
    await db.query('update profiles set joined_at = coalesce(joined_at, now()) where id = $1', [session.userId]);
    res.json(await auth.login(session.email, password));
  });

  // Always the same answer, so it does not reveal which addresses are registered.
  router.post('/forgot', async (req, res) => {
    const email = v.email(req.body.email);
    if ((await db.query('select 1 from profiles where email = $1', [email])).rowCount) {
      await auth.resend(email).catch((err) => console.error('password reset:', err.message));
    }
    res.status(204).end();
  });

  router.post('/password', requireUser, async (req, res) => {
    const next = v.password(req.body.next);
    try {
      await auth.login(req.user.email, String(req.body.current ?? ''));
    } catch (err) {
      // Not 401: she is signed in, only the typed password is wrong.
      if (err.status === 401) throw new HttpError(400, 'הסיסמה הנוכחית שגויה');
      throw err;
    }
    await auth.setPassword(req.user.id, next);
    // A new password ends the existing sessions, this one included, so hand back a fresh one.
    res.json(await auth.login(req.user.email, next));
  });

  router.get('/me', requireUser, async (req, res) => {
    const { id, email, groupId, isSystemAdmin } = req.user;
    const role = !groupId && isSystemAdmin ? 'system_admin' : req.user.role;
    const group = groupId ? (await db.query('select id, name from groups where id = $1', [groupId])).rows[0] : null;
    res.json({ id, email, role, group, isSystemAdmin });
  });

  return router;
};
