import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { addMember, setFirstPassword } from '../lib/members.js';
import * as v from '../lib/validate.js';

export default (ctx) => {
  const { db, requireGroupAdmin } = ctx;
  const router = Router();

  router.get('/', requireGroupAdmin, async (req, res) => {
    const { rows } = await db.query(
      `select id, email, role, joined_at is not null as joined from profiles
       where group_id = $1 order by role, email`,
      [req.user.groupId],
    );
    res.json(rows);
  });

  router.post('/', requireGroupAdmin, async (req, res) => {
    const email = v.email(req.body.email);
    const { id, status } = await addMember(ctx, { email, password: req.body.password, groupId: req.user.groupId, role: 'student' });
    res.status(201).json({ id, email, status });
  });

  // For a forgotten password. Never for the system admin, who may be a member of the group.
  router.post('/:id/password', requireGroupAdmin, async (req, res) => {
    const { rows } = await db.query(
      `select * from profiles where id = $1 and group_id = $2 and role = 'student'`,
      [req.params.id, req.user.groupId],
    );
    if (!rows[0] || rows[0].is_system_admin) throw new HttpError(404, 'התלמידה לא נמצאה');
    await setFirstPassword(ctx, rows[0].id, req.body.password);
    res.status(204).end();
  });

  // The account and everything she added stay; only the membership ends.
  router.delete('/:id', requireGroupAdmin, async (req, res) => {
    const { rowCount } = await db.query(
      `update profiles set group_id = null where id = $1 and group_id = $2 and role = 'student'`,
      [req.params.id, req.user.groupId],
    );
    if (!rowCount) throw new HttpError(404, 'התלמידה לא נמצאה');
    res.status(204).end();
  });

  return router;
};
