import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, PASSWORD } from './helpers/app.js';

let t, root, a, b;
before(async () => {
  t = await startApp();
  root = await t.systemAdmin();
});
after(() => t.stop());

describe('שלד', () => {
  it('health reports server and database', async () => {
    const { body } = await t.api.get('/api/health').expect(200);
    assert.deepEqual(body, { server: 'ok', database: 'ok' });
  });

  it('every table has row level security', async () => {
    const { rows } = await t.db.query(
      `select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`,
    );
    assert.deepEqual(rows, []);
  });
});

describe('קבוצות ותלמידות', () => {
  it('system admin opens a group and its admin joins through the link', async () => {
    await root.post('/admin/groups').send({ name: 'כיתה א', adminEmail: 'Head@Example.com' }).expect(201);
    const head = await t.join('head@example.com');
    const me = await head.get('/auth/me').expect(200);
    assert.equal(me.body.role, 'group_admin');
    assert.equal(me.body.group.name, 'כיתה א');
    await t.login('head@example.com');
    const list = await root.get('/admin/groups').expect(200);
    assert.equal(list.body[0].adminEmail, 'head@example.com');
    assert.equal(list.body[0].joined, true);
  });

  it('a password token cannot be used to set a new password', async () => {
    const res = await t.api.post('/api/auth/login').send({ email: 'head@example.com', password: PASSWORD }).expect(200);
    await t.api.post('/api/auth/set-password').send({ token: res.body.accessToken, password: 'another-password' }).expect(401);
  });

  it('only the system admin opens groups', async () => {
    a = await t.group('alef');
    await a.admin.post('/admin/groups').send({ name: 'x', adminEmail: 'x@example.com' }).expect(403);
    await a.students[0].get('/admin/groups').expect(403);
    await t.api.get('/api/admin/groups').expect(401);
  });

  it('the group admin sees the student list; a student cannot add students', async () => {
    const { body } = await a.admin.get('/students').expect(200);
    assert.equal(body.length, 3);
    await a.students[0].post('/students').send({ emails: ['new@example.com'] }).expect(403);
  });

  it('a student belongs to one group only', async () => {
    b = await t.group('bet', 1);
    const { body } = await b.admin.post('/students').send({ emails: ['alef-0@example.com', 'bad', 'ok@example.com'] }).expect(200);
    assert.deepEqual(body.results.map((r) => r.status), ['error', 'error', 'invited']);
    const again = await b.admin.post('/students').send({ emails: ['ok@example.com'] }).expect(200);
    assert.equal(again.body.results[0].status, 'resent');
  });
});

describe('מקצועות', () => {
  let subject;
  it('a student adds a subject that her whole group sees', async () => {
    subject = (await a.students[0].post('/subjects').send({ name: 'מתמטיקה' }).expect(201)).body;
    const { body } = await a.students[1].get('/subjects').expect(200);
    assert.deepEqual(body.map((s) => s.name), ['מתמטיקה']);
    await a.students[1].get(`/subjects/${subject.id}`).expect(200);
  });

  it('other groups cannot see or change it', async () => {
    assert.deepEqual((await b.students[0].get('/subjects').expect(200)).body, []);
    await b.students[0].get(`/subjects/${subject.id}`).expect(404);
    await b.admin.patch(`/subjects/${subject.id}`).send({ name: 'x' }).expect(404);
    await b.admin.delete(`/subjects/${subject.id}`).expect(404);
  });

  it('only the creator or the group admin renames or deletes', async () => {
    await a.students[1].patch(`/subjects/${subject.id}`).send({ name: 'x' }).expect(403);
    await a.students[1].delete(`/subjects/${subject.id}`).expect(403);
    await a.students[0].patch(`/subjects/${subject.id}`).send({ name: 'גאומטריה' }).expect(200);
    await a.admin.patch(`/subjects/${subject.id}`).send({ name: 'אלגברה' }).expect(200);
    await a.students[0].delete(`/subjects/${subject.id}`).expect(204);
  });
});
