import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { assertCanEdit, getGroupSubject } from '../lib/permissions.js';
import * as v from '../lib/validate.js';

const view = (l) => ({ id: l.id, subjectId: l.subject_id, title: l.title, url: l.url, createdBy: l.created_by });
const title = (value) => v.text(value, 'כותרת', { max: 120 });

/** Only http and https; anything else (javascript:, data:, file:...) could run or read something in the browser. */
function webUrl(value) {
  let parsed;
  try {
    if (typeof value === 'string') parsed = new URL(value.trim());
  } catch { /* not a URL */ }
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || parsed.href.length > 2000) {
    throw new HttpError(400, 'צריך להזין כתובת שמתחילה ב-http או https, עד 2000 תווים');
  }
  return parsed.href;
}

export default ({ db, requireMember }) => {
  const router = Router();
  router.use(requireMember);

  async function getGroupLink(user, id) {
    const { rows } = await db.query('select * from links where id = $1 and group_id = $2', [id, user.groupId]);
    if (!rows[0]) throw new HttpError(404, 'הקישור לא נמצא');
    return rows[0];
  }

  router.get('/', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.query.subjectId);
    const { rows } = await db.query('select * from links where subject_id = $1 order by created_at desc, id', [subject.id]);
    res.json(rows.map(view));
  });

  router.post('/', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.body.subjectId);
    const { rows } = await db.query(
      'insert into links (group_id, subject_id, title, url, created_by) values ($1, $2, $3, $4, $5) returning *',
      [req.user.groupId, subject.id, title(req.body.title), webUrl(req.body.url), req.user.id],
    );
    res.status(201).json(view(rows[0]));
  });

  router.patch('/:id', async (req, res) => {
    const link = await getGroupLink(req.user, req.params.id);
    assertCanEdit(req.user, link);
    const next = {
      title: req.body.title === undefined ? link.title : title(req.body.title),
      url: req.body.url === undefined ? link.url : webUrl(req.body.url),
    };
    const { rows } = await db.query('update links set title = $2, url = $3 where id = $1 returning *', [link.id, next.title, next.url]);
    res.json(view(rows[0]));
  });

  router.delete('/:id', async (req, res) => {
    const link = await getGroupLink(req.user, req.params.id);
    assertCanEdit(req.user, link);
    await db.query('delete from links where id = $1', [link.id]);
    res.status(204).end();
  });

  return router;
};
