import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers/app.js';

let t, a, b, math, otherSubject;
before(async () => {
  t = await startApp();
  a = await t.group('alef', 1);
  b = await t.group('bet', 1);
  math = (await a.students[0].post('/subjects').send({ name: 'מתמטיקה' }).expect(201)).body;
  otherSubject = (await b.students[0].post('/subjects').send({ name: 'אנגלית' }).expect(201)).body;
});
after(() => t.stop());

const lesson = (week, extra) => ({ week, day: 1, start: '09:00', end: '10:30', subjectId: math.id, ...extra });
const get = async (client, week) => (await client.get(`/schedule${week ? `?week=${week}` : ''}`).expect(200)).body;
const at = async (iso) => {
  t.clock.time = new Date(iso);
  const { currentWeek, week, today } = await get(a.students[0]);
  assert.equal(week, currentWeek, 'the current week is the default');
  return [currentWeek, today];
};

describe('גבול השבוע: צאת הכוכבים בירושלים', () => {
  // Published Hebcal times for Jerusalem, sun 8.5 degrees below the horizon (rounded to the minute).
  // Each case is checked 90 seconds before and 90 seconds after.
  const published = [
    ['summer (IDT)', '2026-06-27T20:31:00+03:00', '2026-06-21', '2026-06-28'],
    ['summer, another source (IDT)', '2026-06-13T20:27:00+03:00', '2026-06-07', '2026-06-14'],
    ['winter (IST)', '2026-12-12T17:16:00+02:00', '2026-12-06', '2026-12-13'],
    ['winter (IST)', '2026-12-19T17:18:00+02:00', '2026-12-13', '2026-12-20'],
    ['winter, over the new year (IST)', '2027-01-02T17:26:00+02:00', '2026-12-27', '2027-01-03'],
  ];
  for (const [name, tzeit, oldWeek, newWeek] of published) {
    it(`${name}: ${tzeit}`, async () => {
      const time = Date.parse(tzeit);
      assert.deepEqual(await at(time - 90_000), [oldWeek, null]); // still Shabbat
      assert.deepEqual(await at(time + 90_000), [newWeek, 0]); // motzaei shabbat
    });
  }

  it('the same clock time falls on different sides in summer and winter', async () => {
    assert.deepEqual(await at('2026-06-27T18:00:00+03:00'), ['2026-06-21', null]);
    assert.deepEqual(await at('2026-12-19T18:00:00+02:00'), ['2026-12-20', 0]);
  });

  // Israel 2026: clocks move forward Friday 27 March and back Sunday 25 October.
  it('stays correct around both clock changes', async () => {
    assert.deepEqual(await at('2026-03-21T19:00:00+02:00'), ['2026-03-22', 0]);
    assert.deepEqual(await at('2026-03-28T19:00:00+03:00'), ['2026-03-22', null]);
    assert.deepEqual(await at('2026-10-24T19:00:00+03:00'), ['2026-10-25', 0]);
    assert.deepEqual(await at('2026-10-31T17:00:00+02:00'), ['2026-10-25', null]);
    assert.deepEqual(await at('2026-10-31T17:45:00+02:00'), ['2026-11-01', 0]);
  });

  it('weekdays follow the Jerusalem date, not the UTC date', async () => {
    assert.deepEqual(await at('2026-12-27T00:30:00+02:00'), ['2026-12-27', 1]);
    assert.deepEqual(await at('2026-12-31T23:30:00+02:00'), ['2026-12-27', 5]);
    assert.deepEqual(await at('2027-01-01T12:00:00+02:00'), ['2026-12-27', 6]);
    assert.deepEqual(await at('2027-01-02T00:30:00+02:00'), ['2026-12-27', null]);
  });
});

describe('מערכת שעות', () => {
  const week = '2027-02-07';
  let id;

  it('a week that was never created is empty', async () => {
    assert.deepEqual((await get(a.students[0], week)).lessons, []);
  });

  it('the group admin adds, edits and deletes; students see it', async () => {
    const created = (await a.admin.post('/schedule').send(lesson(week)).expect(201)).body;
    id = created.id;
    await a.admin.post('/schedule').send(lesson(week, { day: 0, start: '20:00', end: '21:00' })).expect(201);
    const { lessons } = await get(a.students[0], week);
    assert.deepEqual(lessons.map((l) => [l.day, l.start, l.end, l.subjectName]), [
      [0, '20:00', '21:00', 'מתמטיקה'],
      [1, '09:00', '10:30', 'מתמטיקה'],
    ]);
    await a.admin.patch(`/schedule/${id}`).send({ day: 3, end: '11:00' }).expect(200);
    const edited = (await get(a.students[0], week)).lessons.find((l) => l.id === id);
    assert.deepEqual([edited.day, edited.start, edited.end], [3, '09:00', '11:00']);
  });

  it('a motzaei shabbat lesson shows in the new week once it starts', async () => {
    t.clock.time = new Date('2027-02-06T23:00:00+02:00');
    const view = await get(a.students[0]);
    assert.equal(view.week, week);
    assert.equal(view.lessons.filter((l) => l.day === view.today).length, 1);
    assert.deepEqual((await get(a.students[0], '2027-01-31')).lessons, []);
  });

  it('a student cannot change the schedule', async () => {
    const s = a.students[0];
    await s.post('/schedule').send(lesson(week)).expect(403);
    await s.patch(`/schedule/${id}`).send({ day: 2 }).expect(403);
    await s.delete(`/schedule/${id}`).expect(403);
    await t.api.get('/api/schedule').expect(401);
  });

  it('other groups see nothing and cannot touch it', async () => {
    assert.deepEqual((await get(b.students[0], week)).lessons, []);
    await b.admin.patch(`/schedule/${id}`).send({ day: 2 }).expect(404);
    await b.admin.delete(`/schedule/${id}`).expect(404);
    await a.admin.post('/schedule').send(lesson(week, { subjectId: otherSubject.id })).expect(404);
    await a.admin.patch(`/schedule/${id}`).send({ subjectId: otherSubject.id }).expect(404);
    await a.admin.patch('/schedule/not-an-id').send({ day: 2 }).expect(404);
  });

  it('rejects bad input', async () => {
    const bad = [{ day: 7 }, { day: '' }, { day: null }, { start: '25:00' }, { start: '9' }, { end: '09:00' }, { end: '08:00' }];
    for (const extra of bad) await a.admin.post('/schedule').send(lesson(week, extra)).expect(400);
    await a.admin.patch(`/schedule/${id}`).send({ end: '08:00' }).expect(400);
    for (const w of ['2027-02-08', '2027-02-30', 'x', '0000-01-02']) await a.students[0].get(`/schedule?week=${w}`).expect(400);
  });

  it('a subject with lessons cannot be deleted', async () => {
    await a.admin.delete(`/subjects/${math.id}`).expect(409);
  });

  it('deleting a lesson removes it', async () => {
    await a.admin.delete(`/schedule/${id}`).expect(204);
    assert.equal((await get(a.students[0], week)).lessons.length, 1);
    await a.admin.delete(`/schedule/${id}`).expect(404);
  });
});

describe('שכפול מהשבוע הקודם', () => {
  const source = '2027-03-07';
  const target = '2027-03-14';
  const strip = (lessons) => lessons.map(({ id, ...rest }) => rest);
  before(async () => {
    await a.admin.post('/schedule').send(lesson(source)).expect(201);
    await a.admin.post('/schedule').send(lesson(source, { day: 0, start: '21:00', end: '22:00' })).expect(201);
  });

  it('only the group admin duplicates, and only her own group', async () => {
    await a.students[0].post('/schedule/duplicate').send({ week: target }).expect(403);
    await b.admin.post('/schedule/duplicate').send({ week: target }).expect(409); // her previous week is empty
    assert.deepEqual((await get(a.admin, target)).lessons, []);
  });

  it('copies the week; changing the copy leaves the source alone', async () => {
    const original = (await get(a.admin, source)).lessons;
    const copy = (await a.admin.post('/schedule/duplicate').send({ week: target }).expect(201)).body;
    assert.equal(copy.week, target);
    assert.deepEqual(strip(copy.lessons), strip(original));
    await a.admin.patch(`/schedule/${copy.lessons[0].id}`).send({ start: '20:30' }).expect(200);
    await a.admin.delete(`/schedule/${copy.lessons[1].id}`).expect(204);
    assert.deepEqual((await get(a.admin, source)).lessons, original);
  });

  it('is blocked when the target week already has lessons', async () => {
    const before = (await get(a.admin, target)).lessons;
    await a.admin.post('/schedule/duplicate').send({ week: target }).expect(409);
    assert.deepEqual((await get(a.admin, target)).lessons, before);
  });

  it('two clicks at once copy only once', async () => {
    const next = '2027-03-21';
    const results = await Promise.all([1, 2].map(() => a.admin.post('/schedule/duplicate').send({ week: next })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal((await get(a.admin, next)).lessons.length, 1);
  });

  it('without a week it fills the current one', async () => {
    t.clock.time = new Date('2027-03-30T12:00:00+03:00');
    const { body } = await a.admin.post('/schedule/duplicate').expect(201);
    assert.equal(body.week, '2027-03-28');
  });
});
