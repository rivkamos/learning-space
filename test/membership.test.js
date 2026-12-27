import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, PASSWORD } from './helpers/app.js';

let t, root, a, b;
before(async () => {
  t = await startApp();
  root = await t.systemAdmin();
  a = await t.group('alef', 3);
  b = await t.group('bet', 1);
});
after(() => t.stop());

const linkToken = (email) => {
  const mail = t.auth.sent.findLast((m) => m.email === email);
  return new URLSearchParams(new URL(mail.link).hash.slice(1)).get('access_token');
};

describe('סיסמה', () => {
  it('a forgotten password is replaced through an emailed link', async () => {
    const before = t.auth.sent.length;
    await t.api.post('/api/auth/forgot').send({ email: 'alef-0@example.com' }).expect(204);
    assert.equal(t.auth.sent.length, before + 1);
    await t.api.post('/api/auth/set-password').send({ token: linkToken('alef-0@example.com'), password: 'brand-new-pass' }).expect(200);
    await t.api.post('/api/auth/login').send({ email: 'alef-0@example.com', password: PASSWORD }).expect(401);
    await t.login('alef-0@example.com', 'brand-new-pass');
  });

  it('an unknown address gets the same answer and no mail', async () => {
    const before = t.auth.sent.length;
    await t.api.post('/api/auth/forgot').send({ email: 'nobody@example.com' }).expect(204);
    assert.equal(t.auth.sent.length, before);
  });

  it('changing the password needs the current one', async () => {
    const me = a.students[1];
    await me.post('/auth/password').send({ current: 'wrong-password', next: 'brand-new-pass' }).expect(400);
    await me.post('/auth/password').send({ current: PASSWORD, next: 'short' }).expect(400);
    const changed = await me.post('/auth/password').send({ current: PASSWORD, next: 'brand-new-pass' }).expect(200);
    assert.ok(changed.body.accessToken && changed.body.refreshToken);
    await t.login('alef-1@example.com', 'brand-new-pass');
    await t.api.post('/api/auth/password').send({ current: PASSWORD, next: 'brand-new-pass' }).expect(401);
  });
});

describe('הסרה והעברה', () => {
  let subject;
  it('a removed student loses access and what she added stays', async () => {
    const student = a.students[2];
    subject = (await student.post('/subjects').send({ name: 'לוגיקה' }).expect(201)).body;
    await a.students[1].delete(`/students/${student.id}`).expect(403);
    await b.admin.delete(`/students/${student.id}`).expect(404);
    await a.admin.delete(`/students/${student.id}`).expect(204);
    await student.get('/subjects').expect(403);
    await student.get('/chat/messages').expect(403);
    assert.equal((await student.get('/auth/me').expect(200)).body.group, null);
    assert.equal((await a.admin.get('/subjects').expect(200)).body.length, 1);
  });

  it('the group admin cannot be removed', async () => {
    const me = (await a.admin.get('/auth/me')).body;
    await a.admin.delete(`/students/${me.id}`).expect(404);
  });

  it('a removed student can be added to another group with her password', async () => {
    const { body } = await b.admin.post('/students').send({ email: 'alef-2@example.com', password: 'ignored-password' }).expect(201);
    // Her own password stays.
    assert.equal(body.status, 'added');
    const student = await t.login('alef-2@example.com');
    assert.deepEqual((await student.get('/subjects').expect(200)).body, []);
    await student.patch(`/subjects/${subject.id}`).send({ name: 'x' }).expect(404);
  });

  it('the system admin moves a student between groups', async () => {
    const student = a.students[1];
    await a.admin.post(`/admin/students/${student.id}/move`).send({ groupId: b.id }).expect(403);
    await root.post(`/admin/students/${student.id}/move`).send({ groupId: b.id }).expect(204);
    assert.equal((await student.get('/auth/me')).body.group.name, 'bet');
    const members = (await root.get(`/admin/groups/${b.id}/members`).expect(200)).body;
    assert.ok(members.some((m) => m.id === student.id));
  });
});

describe('החלפת מנהלת ומחיקת קבוצה', () => {
  it('the system admin replaces the group admin with a member', async () => {
    const next = a.students[0];
    await a.admin.post(`/admin/groups/${a.id}/admin`).send({ email: 'alef-0@example.com' }).expect(403);
    await root.post(`/admin/groups/${a.id}/admin`).send({ email: 'bet-0@example.com' }).expect(409);
    await root.post(`/admin/groups/${a.id}/admin`).send({ email: 'alef-0@example.com' }).expect(204);
    assert.equal((await next.get('/auth/me')).body.role, 'group_admin');
    assert.equal((await a.admin.get('/auth/me')).body.role, 'student');
    await a.admin.get('/students').expect(403);
  });

  it('a new address can be made group admin', async () => {
    await root.post(`/admin/groups/${a.id}/admin`).send({ email: 'fresh@example.com', password: PASSWORD }).expect(204);
    const fresh = await t.join('fresh@example.com');
    assert.equal((await fresh.get('/auth/me')).body.role, 'group_admin');
  });

  it('deleting a group needs its name, removes its content and keeps the accounts', async () => {
    const subject = (await b.admin.post('/subjects').send({ name: 'אנגלית' }).expect(201)).body;
    const subjectId = subject.id;
    const task = (await b.admin.post('/tasks').send({ subjectId, title: 'חיבור', dueDate: '2030-01-01' }).expect(201)).body;
    await b.admin.put(`/tasks/${task.id}/done`).send().expect((res) => assert.ok(res.status < 300));
    await b.admin.post('/links').send({ subjectId, title: 'מילון', url: 'https://example.com' }).expect(201);
    await b.admin.post('/schedule').send({ week: '2030-01-06', subjectId, day: 1, start: '09:00', end: '10:00' }).expect(201);
    await b.admin.post('/chat/messages').send({ body: 'שלום' }).expect(201);

    await b.admin.delete(`/admin/groups/${b.id}`).expect(403);
    await root.delete(`/admin/groups/${b.id}`).send({ name: 'wrong' }).expect(400);
    await root.delete(`/admin/groups/${b.id}`).send({ name: 'bet' }).expect(204);

    assert.equal((await b.admin.get('/auth/me')).body.group, null);
    assert.equal((await root.get('/admin/groups')).body.length, 1);
    // The other group is untouched.
    assert.equal((await a.admin.get('/subjects')).status, 200);
  });
});
