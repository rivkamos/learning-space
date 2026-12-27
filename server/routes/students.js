import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { inviteMember } from '../lib/members.js';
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

  // One bad address does not stop the others, so each gets its own result.
  router.post('/', requireGroupAdmin, async (req, res) => {
    const { emails } = req.body;
    if (!Array.isArray(emails) || !emails.length) throw new HttpError(400, 'חסרות כתובות מייל');
    if (emails.length > 60) throw new HttpError(400, 'עד 60 כתובות בכל פעם');
    const results = [];
    for (const raw of emails) {
      try {
        const email = v.email(raw);
        const { status } = await inviteMember(ctx, { email, groupId: req.user.groupId, role: 'student' });
        results.push({ email, status });
      } catch (err) {
        if (!(err instanceof HttpError)) throw err;
        results.push({ email: String(raw), status: 'error', error: err.message });
      }
    }
    res.json({ results });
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
