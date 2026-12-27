import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import { getGroupSubject } from '../lib/permissions.js';
import { addDays, currentWeek, weekday } from '../lib/week.js';

function weekStart(value) {
  const ok = typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value)
    && !Number.isNaN(Date.parse(value)) && addDays(value, 0) === value && weekday(value) === 0;
  if (!ok) throw new HttpError(400, 'שבוע לא תקין');
  return value;
}

function lessonFields({ day, start, end }) {
  if (!Number.isInteger(day) || day < 0 || day > 6) throw new HttpError(400, 'יום לא תקין');
  for (const time of [start, end]) {
    if (typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'שעה לא תקינה');
  }
  if (end <= start) throw new HttpError(400, 'שעת הסיום צריכה להיות אחרי שעת ההתחלה');
  return [day, start, end];
}

const SELECT = `select l.id, l.day, to_char(l.start_time, 'HH24:MI') as start, to_char(l.end_time, 'HH24:MI') as "end",
  l.subject_id as "subjectId", s.name as "subjectName"
  from lessons l join subjects s on s.id = l.subject_id`;

export default ({ db, now, requireMember, requireGroupAdmin }) => {
  const router = Router();

  async function weekView(groupId, week) {
    const current = currentWeek(now());
    const { rows } = await db.query(
      `${SELECT} where l.group_id = $1 and l.week_start = $2 order by l.day, l.start_time, l.end_time, s.name`,
      [groupId, week ?? current.week],
    );
    return { week: week ?? current.week, currentWeek: current.week, today: current.today, lessons: rows };
  }

  const one = async (id) => (await db.query(`${SELECT} where l.id = $1`, [id])).rows[0];

  async function getGroupLesson(user, id) {
    const { rows } = await db.query(`${SELECT} where l.id = $1 and l.group_id = $2`, [id, user.groupId]);
    if (!rows[0]) throw new HttpError(404, 'השיעור לא נמצא');
    return rows[0];
  }

  router.get('/', requireMember, async (req, res) => {
    const week = req.query.week === undefined ? undefined : weekStart(req.query.week);
    res.json(await weekView(req.user.groupId, week));
  });

  router.post('/', requireGroupAdmin, async (req, res) => {
    const week = weekStart(req.body.week);
    const fields = lessonFields(req.body);
    const subject = await getGroupSubject(db, req.user, req.body.subjectId);
    const { rows } = await db.query(
      `insert into lessons (group_id, subject_id, week_start, day, start_time, end_time, created_by)
       values ($1, $2, $3, $4, $5, $6, $7) returning id`,
      [req.user.groupId, subject.id, week, ...fields, req.user.id],
    );
    res.status(201).json(await one(rows[0].id));
  });

  // Copies the lessons of the week before `week` (default: the current week) into it.
  router.post('/duplicate', requireGroupAdmin, async (req, res) => {
    const week = req.body.week === undefined ? currentWeek(now()).week : weekStart(req.body.week);
    const { groupId, id: userId } = req.user;
    const client = await db.connect();
    try {
      await client.query('begin');
      // Two requests for the same week run one after the other, so it is never filled twice.
      await client.query('select pg_advisory_xact_lock(hashtext($1))', [`${groupId} ${week}`]);
      const existing = await client.query('select 1 from lessons where group_id = $1 and week_start = $2 limit 1', [groupId, week]);
      if (existing.rowCount) throw new HttpError(409, 'בשבוע הזה כבר יש שיעורים');
      const copied = await client.query(
        `insert into lessons (group_id, subject_id, week_start, day, start_time, end_time, created_by)
         select group_id, subject_id, $2::date, day, start_time, end_time, $4
         from lessons where group_id = $1 and week_start = $3`,
        [groupId, week, addDays(week, -7), userId],
      );
      if (!copied.rowCount) throw new HttpError(409, 'בשבוע הקודם אין שיעורים לשכפל');
      await client.query('commit');
    } catch (err) {
      await client.query('rollback');
      throw err;
    } finally {
      client.release();
    }
    res.status(201).json(await weekView(groupId, week));
  });

  router.patch('/:id', requireGroupAdmin, async (req, res) => {
    const lesson = await getGroupLesson(req.user, req.params.id);
    const next = { ...lesson, ...req.body };
    const fields = lessonFields(next);
    const subject = await getGroupSubject(db, req.user, next.subjectId);
    await db.query(
      'update lessons set subject_id = $2, day = $3, start_time = $4, end_time = $5 where id = $1',
      [lesson.id, subject.id, ...fields],
    );
    res.json(await one(lesson.id));
  });

  router.delete('/:id', requireGroupAdmin, async (req, res) => {
    const lesson = await getGroupLesson(req.user, req.params.id);
    await db.query('delete from lessons where id = $1', [lesson.id]);
    res.status(204).end();
  });

  return router;
};
