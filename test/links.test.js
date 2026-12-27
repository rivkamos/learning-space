import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp } from './helpers/app.js';

let t, a, b, subject, otherSubject, link;
before(async () => {
  t = await startApp();
  a = await t.group('alef');
  b = await t.group('bet', 1);
  subject = (await a.students[0].post('/subjects').send({ name: 'מתמטיקה' }).expect(201)).body;
  otherSubject = (await b.students[0].post('/subjects').send({ name: 'היסטוריה' }).expect(201)).body;
});
after(() => t.stop());

const list = async (client) => (await client.get(`/links?subjectId=${subject.id}`).expect(200)).body;
const add = (client, body) => client.post('/links').send({ subjectId: subject.id, title: 'סיכום', url: 'https://example.com/a', ...body });

describe('קישורים לחומרים ולמדיה', () => {
  it('a student adds a titled link that her whole group can open', async () => {
    link = (await add(a.students[0], { title: ' דף נוסחאות ', url: 'https://example.com/formulas?p=1#x' }).expect(201)).body;
    assert.equal(link.title, 'דף נוסחאות');
    assert.equal(link.url, 'https://example.com/formulas?p=1#x');
    assert.equal(link.createdBy, a.students[0].id);
    assert.deepEqual(await list(a.students[1]), [link]);
    assert.deepEqual(await list(a.admin), [link]);
  });

  it('accepts http as well as https, and returns the parsed form', async () => {
    const { body } = await add(a.students[0], { url: '  HTTP://Example.COM  ' }).expect(201);
    assert.equal(body.url, 'http://example.com/');
    await a.students[0].delete(`/links/${body.id}`).expect(204);
  });

  it('rejects every other kind of address, when adding and when editing', async () => {
    const bad = [
      'javascript:alert(1)', ' JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,<script>alert(1)</script>',
      'file:///etc/passwd', 'ftp://example.com/a', 'mailto:x@example.com', 'blob:https://example.com/x',
      'example.com', '//example.com', '/relative', 'http://', 'https://exa mple.com', '', '   ', 7, null, ['https://example.com'],
      `https://example.com/${'a'.repeat(2000)}`,
    ];
    for (const url of bad) {
      await add(a.students[0], { url }).expect(400);
      await a.students[0].patch(`/links/${link.id}`).send({ url }).expect(400);
    }
    assert.deepEqual(await list(a.students[0]), [link]);
  });

  it('requires a title of reasonable length', async () => {
    for (const title of ['', '  ', 'א'.repeat(121), undefined]) await add(a.students[0], { title }).expect(400);
    await a.students[0].patch(`/links/${link.id}`).send({ title: ' ' }).expect(400);
  });

  it('a student edits and deletes only her own link', async () => {
    await a.students[1].patch(`/links/${link.id}`).send({ title: 'x' }).expect(403);
    await a.students[1].delete(`/links/${link.id}`).expect(403);
    assert.deepEqual(await list(a.students[0]), [link]);
    const { body } = await a.students[0].patch(`/links/${link.id}`).send({ title: 'חדש' }).expect(200);
    assert.deepEqual(body, { ...link, title: 'חדש' });
    const moved = await a.students[0].patch(`/links/${link.id}`).send({ url: 'https://example.org/b' }).expect(200);
    assert.deepEqual(moved.body, { ...link, title: 'חדש', url: 'https://example.org/b' });
  });

  it('the group admin edits and deletes any link', async () => {
    const extra = (await add(a.students[1]).expect(201)).body;
    const { body } = await a.admin.patch(`/links/${extra.id}`).send({ title: 'תוקן' }).expect(200);
    assert.equal(body.createdBy, a.students[1].id);
    await a.admin.delete(`/links/${extra.id}`).expect(204);
    assert.equal((await list(a.students[0])).length, 1);
  });

  it('other groups get 404 and cannot see or change anything', async () => {
    for (const client of [b.students[0], b.admin]) {
      await client.get(`/links?subjectId=${subject.id}`).expect(404);
      await add(client).expect(404);
      await client.patch(`/links/${link.id}`).send({ title: 'x' }).expect(404);
      await client.delete(`/links/${link.id}`).expect(404);
    }
    await add(a.students[0], { subjectId: otherSubject.id }).expect(404);
    assert.equal((await list(a.students[0]))[0].title, 'חדש');
  });

  it('a missing or malformed id is 404; a visitor is 401', async () => {
    await a.students[0].get('/links').expect(404);
    await a.students[0].get('/links?subjectId=nope').expect(404);
    await a.students[0].delete('/links/nope').expect(404);
    await t.api.get(`/api/links?subjectId=${subject.id}`).expect(401);
    await t.api.post('/api/links').send({}).expect(401);
    await (await t.systemAdmin()).get(`/links?subjectId=${subject.id}`).expect(403);
  });

  it('a subject with links cannot be deleted until they are gone', async () => {
    await a.admin.delete(`/subjects/${subject.id}`).expect(409);
    await a.students[0].delete(`/links/${link.id}`).expect(204);
    assert.deepEqual(await list(a.students[0]), []);
    await a.admin.delete(`/subjects/${subject.id}`).expect(204);
  });
});
