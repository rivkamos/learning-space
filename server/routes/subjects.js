import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { assertCanEdit, getGroupSubject } from '../lib/permissions.js';
import * as v from '../lib/validate.js';

const view = (s) => ({ id: s.id, name: s.name, createdBy: s.created_by });

export default ({ db, requireMember }) => {
  const router = Router();
  router.use(requireMember);

  router.get('/', async (req, res) => {
    const { rows } = await db.query('select * from subjects where group_id = $1 order by name', [req.user.groupId]);
    res.json(rows.map(view));
  });

  router.get('/:id', async (req, res) => {
    res.json(view(await getGroupSubject(db, req.user, req.params.id)));
  });

  router.post('/', async (req, res) => {
    const name = v.text(req.body.name, 'שם המקצוע', { max: 80 });
    const { rows } = await db.query(
      'insert into subjects (group_id, name, created_by) values ($1, $2, $3) returning *',
      [req.user.groupId, name, req.user.id],
    );
    res.status(201).json(view(rows[0]));
  });

  router.patch('/:id', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.params.id);
    assertCanEdit(req.user, subject);
    const name = v.text(req.body.name, 'שם המקצוע', { max: 80 });
    const { rows } = await db.query('update subjects set name = $2 where id = $1 returning *', [subject.id, name]);
    res.json(view(rows[0]));
  });

  // Every table holding subject content references subjects with "on delete restrict".
  router.delete('/:id', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.params.id);
    assertCanEdit(req.user, subject);
    try {
      await db.query('delete from subjects where id = $1', [subject.id]);
    } catch (err) {
      if (err.code === '23503' || err.code === '23001') throw new HttpError(409, 'אי אפשר למחוק מקצוע שיש בו תוכן');
      throw err;
    }
    res.status(204).end();
  });

  return router;
};
