import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers/app.js';

let t, root, other, group;
before(async () => {
  t = await startApp();
  root = await t.systemAdmin();
  other = await t.group('other', 0);
});
after(() => t.stop());

describe('מנהלת מערכת שהיא גם מנהלת קבוצה', () => {
  it('another group admin cannot pull her into a group', async () => {
    const { body } = await other.admin.post('/students').send({ emails: ['system@example.com'] }).expect(200);
    assert.equal(body.results[0].status, 'error');
    assert.equal((await root.get('/auth/me')).body.group, null);
  });

  it('she opens a group for herself, with no mail, and keeps both roles', async () => {
    const mails = t.auth.sent.length;
    const res = await root.post('/admin/groups').send({ name: 'שלי', adminEmail: 'system@example.com' }).expect(201);
    group = res.body;
    assert.equal(group.status, 'added');
    assert.equal(t.auth.sent.length, mails);
    const me = (await root.get('/auth/me').expect(200)).body;
    assert.equal(me.role, 'group_admin');
    assert.equal(me.isSystemAdmin, true);
    assert.equal(me.group.name, 'שלי');
    await root.get('/admin/groups').expect(200);
    await root.get('/students').expect(200);
    await root.post('/subjects').send({ name: 'תורת הגרפים' }).expect(201);
  });

  it('she stays system admin after being replaced, and after the group is deleted', async () => {
    await root.post(`/admin/groups/${group.id}/admin`).send({ email: 'next@example.com' }).expect(204);
    assert.equal((await root.get('/auth/me')).body.role, 'student');
    await root.delete(`/admin/groups/${group.id}`).send({ name: 'שלי' }).expect(204);
    const me = (await root.get('/auth/me')).body;
    assert.equal(me.role, 'system_admin');
    assert.equal(me.group, null);
    await root.get('/admin/groups').expect(200);
  });

  it('a group admin who is not the system admin still cannot manage the system', async () => {
    assert.equal((await other.admin.get('/auth/me')).body.isSystemAdmin, false);
    await other.admin.get('/admin/groups').expect(403);
  });
});
