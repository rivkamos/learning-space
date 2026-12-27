import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers/app.js';

let t, a, b;
before(async () => {
  t = await startApp();
  a = await t.group('alef');
  b = await t.group('bet', 1);
});
after(() => t.stop());

const newSubject = async (client, name) => (await client.post('/subjects').send({ name }).expect(201)).body;
const newTask = async (client, subject, title, dueDate, description = '') =>
  (await client.post('/tasks').send({ subjectId: subject.id, title, description, dueDate }).expect(201)).body;
const list = async (client, subject) => (await client.get(`/tasks?subjectId=${subject.id}`).expect(200)).body;
const titles = (tasks) => tasks.map((x) => x.title);
const upcoming = async (client) => (await client.get('/tasks/upcoming').expect(200)).body;
const next = async (client) => (await client.get('/tasks/next').expect(200)).body;

describe('מטלות', () => {
  let math, other, task;
  before(async () => {
    t.clock.time = new Date('2026-03-10T10:00:00Z');
    math = await newSubject(a.students[0], 'מתמטיקה');
    other = await newSubject(a.students[0], 'אנגלית');
  });

  it('a student adds a task with title, explanation and due date, and her whole group sees it', async () => {
    task = await newTask(a.students[0], math, '  תרגיל 1  ', '2026-03-20', 'עמוד 4\nשאלות 1-3');
    for (const client of [a.students[0], a.students[1], a.admin]) {
      const [seen] = await list(client, math);
      assert.equal(seen.id, task.id);
      assert.equal(seen.title, 'תרגיל 1');
      assert.equal(seen.description, 'עמוד 4\nשאלות 1-3');
      assert.equal(seen.dueDate, '2026-03-20');
      assert.equal(seen.createdBy, a.students[0].id);
    }
  });

  it('the list is per subject and sorted by due date', async () => {
    await newTask(a.students[1], math, 'מאוחרת', '2026-05-01');
    await newTask(a.admin, math, 'מוקדמת', '2026-03-01');
    await newTask(a.admin, other, 'חיבור', '2026-03-15');
    assert.deepEqual(titles(await list(a.students[0], math)), ['מוקדמת', 'תרגיל 1', 'מאוחרת']);
    assert.deepEqual(titles(await list(a.students[0], other)), ['חיבור']);
  });

  it('rejects a missing title or a date that is not a real date', async () => {
    const good = { subjectId: math.id, title: 'x', dueDate: '2026-03-20' };
    for (const bad of [{ title: ' ' }, { dueDate: undefined }, { dueDate: '2026-02-30' }, { dueDate: '20/03/2026' }, { title: 'x'.repeat(121) }, { description: 'x'.repeat(2001) }]) {
      await a.students[0].post('/tasks').send({ ...good, ...bad }).expect(400);
    }
    await a.students[0].patch(`/tasks/${task.id}`).send({ dueDate: '2026-13-01' }).expect(400);
    await a.students[0].patch(`/tasks/${task.id}`).send({ title: '' }).expect(400);
  });

  it('a student edits and deletes only what she added', async () => {
    await a.students[1].patch(`/tasks/${task.id}`).send({ title: 'x' }).expect(403);
    await a.students[1].delete(`/tasks/${task.id}`).expect(403);
    const { body } = await a.students[0].patch(`/tasks/${task.id}`).send({ dueDate: '2026-03-21' }).expect(200);
    assert.equal(body.title, 'תרגיל 1');
    assert.equal(body.description, 'עמוד 4\nשאלות 1-3');
    assert.equal(body.dueDate, '2026-03-21');
    const mine = await newTask(a.students[1], math, 'שלי', '2026-04-01');
    await a.students[1].delete(`/tasks/${mine.id}`).expect(204);
    assert.ok(!titles(await list(a.students[1], math)).includes('שלי'));
  });

  it('the group admin edits and deletes everything', async () => {
    const hers = await newTask(a.students[1], math, 'של תלמידה', '2026-04-02');
    await a.admin.patch(`/tasks/${hers.id}`).send({ title: 'תוקן', description: '' }).expect(200);
    await a.admin.delete(`/tasks/${hers.id}`).expect(204);
    await a.admin.patch(`/tasks/${hers.id}`).send({ title: 'x' }).expect(404);
  });

  it('other groups get 404 and the system admin and strangers are refused', async () => {
    const out = b.admin;
    await out.get(`/tasks?subjectId=${math.id}`).expect(404);
    await out.post('/tasks').send({ subjectId: math.id, title: 'x', dueDate: '2026-03-20' }).expect(404);
    await out.patch(`/tasks/${task.id}`).send({ title: 'x' }).expect(404);
    await out.delete(`/tasks/${task.id}`).expect(404);
    await out.put(`/tasks/${task.id}/done`).expect(404);
    await out.delete(`/tasks/${task.id}/done`).expect(404);
    await out.patch('/tasks/not-an-id').send({ title: 'x' }).expect(404);
    assert.deepEqual((await upcoming(out)).tasks, []);
    assert.equal((await next(out)).task, null);
    const root = await t.systemAdmin();
    await root.get('/tasks/upcoming').expect(403);
    await t.api.get('/api/tasks/upcoming').expect(401);
  });

  it('a subject with a task cannot be deleted', async () => {
    await a.admin.delete(`/subjects/${other.id}`).expect(409);
  });
});

describe('סימון V', () => {
  let subject, task;
  before(async () => {
    t.clock.time = new Date('2026-06-01T10:00:00Z');
    subject = await newSubject(a.admin, 'היסטוריה');
    task = await newTask(a.students[0], subject, 'עבודה', '2026-06-03');
  });
  const doneFor = async (client) => (await list(client, subject)).find((x) => x.id === task.id).done;

  it('is personal, keeps the task in the list, and can be undone', async () => {
    assert.equal(await doneFor(a.students[1]), false);
    await a.students[1].put(`/tasks/${task.id}/done`).expect(204);
    await a.students[1].put(`/tasks/${task.id}/done`).expect(204);
    assert.equal(await doneFor(a.students[1]), true);
    assert.equal(await doneFor(a.students[0]), false);
    assert.equal(await doneFor(a.admin), false);
    await a.students[1].delete(`/tasks/${task.id}/done`).expect(204);
    await a.students[1].delete(`/tasks/${task.id}/done`).expect(204);
    assert.equal(await doneFor(a.students[1]), false);
  });

  it('survives editing, and a marked task can still be deleted', async () => {
    await a.students[1].put(`/tasks/${task.id}/done`).expect(204);
    const { body } = await a.students[0].patch(`/tasks/${task.id}`).send({ title: 'עבודה מסכמת' }).expect(200);
    assert.equal(body.done, false);
    assert.equal(await doneFor(a.students[1]), true);
    await a.students[0].delete(`/tasks/${task.id}`).expect(204);
  });
});

describe('המטלות הקרובות', () => {
  let c, subject, me, peer;
  const ids = {};
  before(async () => {
    c = await t.group('gimel');
    [me, peer] = c.students;
    subject = await newSubject(me, 'תנ״ך');
    t.clock.time = new Date('2026-07-15T09:00:00Z');
    for (const [title, date] of [
      ['בעוד שמונה', '2026-07-23'], ['בעוד שבעה', '2026-07-22'], ['היום', '2026-07-15'],
      ['איחור ישן', '2026-01-02'], ['אתמול', '2026-07-14'], ['מחר', '2026-07-16'],
    ]) ids[title] = (await newTask(peer, subject, title, date)).id;
  });

  it('shows overdue first, then the next 7 days from the closest, and nothing further', async () => {
    const { tasks } = await upcoming(me);
    assert.deepEqual(titles(tasks), ['איחור ישן', 'אתמול', 'היום', 'מחר', 'בעוד שבעה']);
    assert.deepEqual(tasks.map((x) => x.overdue), [true, true, false, false, false]);
    assert.equal(tasks[0].subjectName, 'תנ״ך');
  });

  it('leaves out what she marked, and only for her', async () => {
    await me.put(`/tasks/${ids['אתמול']}/done`).expect(204);
    await me.put(`/tasks/${ids['מחר']}/done`).expect(204);
    assert.deepEqual(titles((await upcoming(me)).tasks), ['איחור ישן', 'היום', 'בעוד שבעה']);
    assert.equal((await upcoming(peer)).tasks.length, 5);
  });

  it('the next deadline is the closest unmarked task that is not overdue, with a count of the overdue ones', async () => {
    const mine = await next(me);
    assert.equal(mine.task.title, 'היום');
    assert.equal(mine.overdueCount, 1);
    await me.put(`/tasks/${ids['היום']}/done`).expect(204);
    await me.put(`/tasks/${ids['בעוד שבעה']}/done`).expect(204);
    // Beyond the 7-day window is still the next deadline.
    assert.equal((await next(me)).task.title, 'בעוד שמונה');
  });

  it('is empty when there is nothing to show', async () => {
    await me.put(`/tasks/${ids['איחור ישן']}/done`).expect(204);
    assert.deepEqual((await upcoming(me)).tasks, []);
  });

  it('goes by the calendar date in Jerusalem, in summer and in winter', async () => {
    const at = async (time) => {
      t.clock.time = new Date(time);
      return (await upcoming(peer)).tasks;
    };
    const find = (tasks, title) => tasks.find((x) => x.title === title);
    // 23:59 on the 15th in Jerusalem (UTC+3).
    let tasks = await at('2026-07-15T20:59:00Z');
    assert.equal(find(tasks, 'היום').overdue, false);
    assert.equal(find(tasks, 'בעוד שמונה'), undefined);
    // 00:00 on the 16th in Jerusalem, still the 15th in UTC.
    tasks = await at('2026-07-15T21:00:00Z');
    assert.equal(find(tasks, 'היום').overdue, true);
    assert.equal(find(tasks, 'בעוד שמונה').overdue, false);

    await newTask(peer, subject, 'חורף', '2026-12-20');
    assert.equal(find(await at('2026-12-20T21:59:00Z'), 'חורף').overdue, false);
    assert.equal(find(await at('2026-12-20T22:00:00Z'), 'חורף').overdue, true);
  });
});

describe('פעמון המטלות הפתוחות', () => {
  it('counts every task she has not marked, however far ahead, only in her group', async () => {
    const open = async (client) => titles((await client.get('/tasks/open').expect(200)).body.tasks);
    const subject = await newSubject(a.students[0], 'פיזיקה');
    const far = await newTask(a.students[0], subject, 'רחוקה', '2029-01-01');
    assert.ok((await open(a.students[0])).includes('רחוקה'));
    await a.students[0].put(`/tasks/${far.id}/done`).expect((res) => assert.ok(res.status < 300));
    assert.ok(!(await open(a.students[0])).includes('רחוקה'));
    assert.ok((await open(a.students[1])).includes('רחוקה'));
    assert.deepEqual(await open(b.students[0]), []);
  });
});
