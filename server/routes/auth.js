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

  router.get('/me', requireUser, async (req, res) => {
    const { id, email, role, groupId } = req.user;
    const group = groupId ? (await db.query('select id, name from groups where id = $1', [groupId])).rows[0] : null;
    res.json({ id, email, role, group });
  });

  return router;
};
