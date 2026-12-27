import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { assertCanEdit, getGroupSubject } from '../lib/permissions.js';
import * as v from '../lib/validate.js';

const jerusalem = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });

/** 'YYYY-MM-DD' of a real calendar day. */
function date(value) {
  const match = typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value);
  const parsed = match ? new Date(`${value}T00:00:00Z`) : null;
  if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'תאריך הגשה לא תקין');
  }
  return value;
}

const title = (value) => v.text(value, 'כותרת', { max: 120 });
const description = (value) => v.text(value, 'הסבר', { max: 2000, optional: true });

export default ({ db, now, requireMember }) => {
  const router = Router();
  router.use(requireMember);

  const today = () => jerusalem.format(now());

  // Every read goes through here: the user's group only, with her own V mark.
  // $1 = her group, $2 = her id, $3 = today in Jerusalem; further conditions start at $4.
  async function find(user, where, params = [], tail = '') {
    const { rows } = await db.query(
      `select t.*, s.name as subject_name, t.due_date - $3::date as days_left, d.task_id is not null as done
         from tasks t
         join subjects s on s.id = t.subject_id
         left join task_done d on d.task_id = t.id and d.user_id = $2
        where t.group_id = $1 and ${where}
        order by t.due_date, t.created_at, t.id ${tail}`,
      [user.groupId, user.id, today(), ...params],
    );
    return rows.map((r) => ({
      id: r.id,
      subjectId: r.subject_id,
      subjectName: r.subject_name,
      title: r.title,
      description: r.description,
      dueDate: r.due_date,
      daysLeft: r.days_left,
      overdue: r.days_left < 0,
      done: r.done,
      createdBy: r.created_by,
    }));
  }

  async function getTask(user, id) {
    const [task] = await find(user, 't.id = $4', [id]);
    if (!task) throw new HttpError(404, 'המטלה לא נמצאה');
    return task;
  }

  router.get('/', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.query.subjectId);
    res.json(await find(req.user, 't.subject_id = $4', [subject.id]));
  });

  // For the popup after sign-in. Sorting by date alone already puts the overdue ones first.
  router.get('/upcoming', async (req, res) => {
    res.json({ tasks: await find(req.user, 'd.task_id is null and t.due_date <= $3::date + 7') });
  });

  // For the bell: everything she has not marked yet, however far ahead.
  router.get('/open', async (req, res) => {
    res.json({ tasks: await find(req.user, 'd.task_id is null') });
  });

  // For the home card.
  router.get('/next', async (req, res) => {
    const [task = null] = await find(req.user, 'd.task_id is null and t.due_date >= $3::date', [], 'limit 1');
    const overdue = await find(req.user, 'd.task_id is null and t.due_date < $3::date');
    res.json({ task, overdueCount: overdue.length });
  });

  router.post('/', async (req, res) => {
    const subject = await getGroupSubject(db, req.user, req.body.subjectId);
    const values = [title(req.body.title), description(req.body.description), date(req.body.dueDate)];
    const { rows } = await db.query(
      `insert into tasks (group_id, subject_id, created_by, title, description, due_date)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [req.user.groupId, subject.id, req.user.id, ...values],
    );
    res.status(201).json(await getTask(req.user, rows[0].id));
  });

  router.patch('/:id', async (req, res) => {
    const task = await getTask(req.user, req.params.id);
    assertCanEdit(req.user, { created_by: task.createdBy });
    const { body } = req;
    await db.query('update tasks set title = $2, description = $3, due_date = $4 where id = $1', [
      task.id,
      body.title === undefined ? task.title : title(body.title),
      body.description === undefined ? task.description : description(body.description),
      body.dueDate === undefined ? task.dueDate : date(body.dueDate),
    ]);
    res.json(await getTask(req.user, task.id));
  });

  router.delete('/:id', async (req, res) => {
    const task = await getTask(req.user, req.params.id);
    assertCanEdit(req.user, { created_by: task.createdBy });
    await db.query('delete from tasks where id = $1', [task.id]);
    res.status(204).end();
  });

  router.put('/:id/done', async (req, res) => {
    const task = await getTask(req.user, req.params.id);
    await db.query('insert into task_done (task_id, user_id) values ($1, $2) on conflict do nothing', [task.id, req.user.id]);
    res.status(204).end();
  });

  router.delete('/:id/done', async (req, res) => {
    const task = await getTask(req.user, req.params.id);
    await db.query('delete from task_done where task_id = $1 and user_id = $2', [task.id, req.user.id]);
    res.status(204).end();
  });

  return router;
};
