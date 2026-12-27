import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { addMember, setFirstPassword } from '../lib/members.js';
import { transaction } from '../lib/transaction.js';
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
    if ((await db.query(`select 1 from profiles where email = $1 and (group_id is not null or role = 'system_admin')`, [email])).rowCount) {
      throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
    }
    const group = (await db.query('insert into groups (name) values ($1) returning id, name', [name])).rows[0];
    let status;
    try {
      ({ status } = await addMember(ctx, { email, password: req.body.password, groupId: group.id, role: 'group_admin', allowSystemAdmin: true }));
    } catch (err) {
      await db.query('delete from groups where id = $1', [group.id]);
      throw err;
    }
    res.status(201).json({ ...group, adminEmail: email, joined: true, status });
  });

  router.post('/users/:id/password', requireSystemAdmin, async (req, res) => {
    const { rows } = await db.query('select * from profiles where id = $1', [req.params.id]);
    const target = rows[0];
    if (!target || ((target.is_system_admin || target.role === 'system_admin') && target.id !== req.user.id)) {
      throw new HttpError(404, 'המשתמשת לא נמצאה');
    }
    await setFirstPassword(ctx, target.id, req.body.password);
    res.status(204).end();
  });

  async function findGroup(id) {
    const { rows } = await db.query('select * from groups where id = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'הקבוצה לא נמצאה');
    return rows[0];
  }

  router.get('/groups/:id/members', requireSystemAdmin, async (req, res) => {
    const group = await findGroup(req.params.id);
    const { rows } = await db.query(
      `select id, email, role, joined_at is not null as joined from profiles where group_id = $1 order by role, email`,
      [group.id],
    );
    res.json(rows);
  });

  // The new admin is a member, an unassigned account or a new address. The previous one stays as a student.
  router.post('/groups/:id/admin', requireSystemAdmin, async (req, res) => {
    const group = await findGroup(req.params.id);
    const email = v.email(req.body.email);
    const existing = (await db.query('select * from profiles where email = $1', [email])).rows[0];
    if (existing?.role === 'system_admin' || (existing?.group_id && existing.group_id !== group.id)) {
      throw new HttpError(409, 'הכתובת כבר רשומה במערכת');
    }
    if (existing?.group_id === group.id && existing.role === 'group_admin') throw new HttpError(409, 'כבר מנהלת הקבוצה');
    if (!existing?.group_id) await addMember(ctx, { email, password: req.body.password, groupId: group.id, role: 'student', allowSystemAdmin: true });
    await transaction(db, async (client) => {
      await client.query(`update profiles set role = 'student' where group_id = $1 and role = 'group_admin'`, [group.id]);
      await client.query(`update profiles set role = 'group_admin' where email = $1 and group_id = $2`, [email, group.id]);
    });
    res.status(204).end();
  });

  router.post('/students/:id/move', requireSystemAdmin, async (req, res) => {
    const group = await findGroup(req.body.groupId);
    const { rowCount } = await db.query(
      `update profiles set group_id = $2 where id = $1 and role = 'student' and group_id is not null`,
      [req.params.id, group.id],
    );
    if (!rowCount) throw new HttpError(404, 'התלמידה לא נמצאה');
    res.status(204).end();
  });

  // Irreversible, so the group's name has to be typed. Accounts stay, without a group.
  router.delete('/groups/:id', requireSystemAdmin, async (req, res) => {
    const group = await findGroup(req.params.id);
    if (String(req.body.name ?? '').trim() !== group.name) throw new HttpError(400, 'שם הקבוצה לא תואם');
    await transaction(db, async (client) => {
      // Subjects go last: the other content references them. Done marks go with their tasks.
      for (const table of ['chat_messages', 'tasks', 'links', 'lessons', 'subjects']) {
        await client.query(`delete from ${table} where group_id = $1`, [group.id]);
      }
      await client.query(`update profiles set group_id = null, role = 'student' where group_id = $1`, [group.id]);
      await client.query('delete from groups where id = $1', [group.id]);
    });
    res.status(204).end();
  });

  return router;
};
