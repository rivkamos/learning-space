import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { inviteMember } from '../lib/members.js';
import * as v from '../lib/validate.js';

export default (ctx) => {
  const { db, requireSystemAdmin } = ctx;
  const router = Router();

  router.get('/groups', requireSystemAdmin, async (req, res) => {
    const { rows } = await db.query(
      `select g.id, g.name, p.email as "adminEmail", p.joined_at is not null as joined
       from groups g left join profiles p on p.group_id = g.id and p.role = 'group_admin'
       order by g.created_at`,
    );
    res.json(rows);
  });

  router.post('/groups', requireSystemAdmin, async (req, res) => {
    const name = v.text(req.body.name, 'שם הקבוצה', { max: 80 });
    const email = v.email(req.body.adminEmail);
    if ((await db.query('select 1 from profiles where email = $1', [email])).rowCount) {
      throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
    }
    const group = (await db.query('insert into groups (name) values ($1) returning id, name', [name])).rows[0];
    try {
      await inviteMember(ctx, { email, groupId: group.id, role: 'group_admin' });
    } catch (err) {
      await db.query('delete from groups where id = $1', [group.id]);
      throw err;
    }
    res.status(201).json({ ...group, adminEmail: email, joined: false });
  });

  router.post('/groups/:id/resend', requireSystemAdmin, async (req, res) => {
    const { rows } = await db.query(`select * from profiles where group_id = $1 and role = 'group_admin'`, [req.params.id]);
    if (!rows[0]) throw new HttpError(404, 'לא נמצא');
    res.json(await inviteMember(ctx, { email: rows[0].email, groupId: req.params.id, role: 'group_admin' }));
  });

  return router;
};
