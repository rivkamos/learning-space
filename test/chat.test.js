import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { startApp } from './helpers/app.js';
import { createRealtime } from '../server/lib/realtime.js';

let t, a, b;
before(async () => {
  t = await startApp();
  a = await t.group('alef');
  b = await t.group('bet', 1);
});
after(() => t.stop());

const send = async (client, body) => (await client.post('/chat/messages').send({ body }).expect(201)).body;
const history = async (client, query = '') => (await client.get(`/chat/messages${query}`).expect(200)).body;
const bodies = async (client) => (await history(client)).messages.map((m) => m.body);

describe('צ׳אט', () => {
  it('a message is stored, broadcast to the group channel, and seen by the whole group', async () => {
    t.broadcasts.length = 0;
    const message = await send(a.students[0], '  שלום https://example.com  ');
    assert.equal(message.body, 'שלום https://example.com');
    assert.equal(message.author, 'alef-0');
    assert.equal(message.authorId, a.students[0].id);
    // As it goes over the wire.
    assert.deepEqual(JSON.parse(JSON.stringify(t.broadcasts)), [{ topic: `group:${a.id}`, event: 'message', payload: message }]);
    assert.deepEqual((await history(a.students[1])).messages, [message]);
    assert.deepEqual(await bodies(a.admin), [message.body]);
  });

  it('only non-empty text of a limited length is accepted', async () => {
    t.broadcasts.length = 0;
    for (const body of [undefined, '', '   ', 5, { url: 'x' }, 'a'.repeat(2001), 'a\u0000b']) {
      await a.students[0].post('/chat/messages').send({ body }).expect(400);
    }
    assert.equal(t.broadcasts.length, 0);
    assert.equal((await bodies(a.admin)).length, 1);
  });

  it('a failed broadcast neither loses nor fails the message', async () => {
    t.broadcasts.push = () => { throw new Error('realtime is down'); };
    try {
      const message = await send(a.students[0], 'בלי שידור');
      assert.ok((await bodies(a.students[1])).includes('בלי שידור'));
      await a.admin.delete(`/chat/messages/${message.id}`).expect(204);
      assert.ok(!(await bodies(a.students[1])).includes('בלי שידור'));
    } finally {
      delete t.broadcasts.push;
    }
  });

  it('other groups and outsiders cannot read, write or delete', async () => {
    const [first] = (await history(a.admin)).messages;
    assert.deepEqual(await bodies(b.students[0]), []);
    assert.deepEqual((await history(b.admin, `?from=1`)).messages, []);
    assert.deepEqual((await history(b.admin, `?before=${first.id + 1000}`)).messages, []);
    t.broadcasts.length = 0;
    await send(b.students[0], 'של בית');
    assert.equal(t.broadcasts[0].topic, `group:${b.id}`);
    assert.ok(!(await bodies(a.admin)).includes('של בית'));
    await b.admin.delete(`/chat/messages/${first.id}`).expect(404);
    assert.ok((await bodies(a.admin)).includes(first.body));

    await t.api.get('/api/chat/messages').expect(401);
    await t.api.post('/api/chat/messages').send({ body: 'x' }).expect(401);
    await t.api.get('/api/chat/config').expect(401);
    const root = await t.systemAdmin();
    await root.get('/chat/messages').expect(403);
    await root.get('/chat/config').expect(403);
  });

  it('history comes in pages, oldest first', async () => {
    const c = await t.group('gimel', 1);
    const sent = [];
    for (let i = 0; i < 103; i++) sent.push(await send(c.admin, `${i}`));
    const latest = await history(c.students[0]);
    assert.equal(latest.hasMore, true);
    assert.deepEqual(latest.messages.map((m) => m.body), sent.slice(3).map((m) => m.body));
    const older = await history(c.students[0], `?before=${latest.messages[0].id}`);
    assert.equal(older.hasMore, false);
    assert.deepEqual(older.messages.map((m) => m.body), ['0', '1', '2']);
    const from = await history(c.students[0], `?from=${sent[1].id}`);
    assert.equal(from.messages.length, 102);
    assert.equal(from.hasMore, false);
    await c.students[0].get('/chat/messages?before=abc').expect(404);
  });
});

describe('מחיקת הודעות', () => {
  it('the group admin deletes for everyone, live and after reload', async () => {
    const message = await send(a.students[0], 'למחיקה');
    t.broadcasts.length = 0;
    await a.admin.delete(`/chat/messages/${message.id}`).expect(204);
    assert.deepEqual(t.broadcasts, [{ topic: `group:${a.id}`, event: 'delete', payload: { id: message.id } }]);
    for (const client of [a.admin, ...a.students]) assert.ok(!(await bodies(client)).includes('למחיקה'));
    await a.admin.delete(`/chat/messages/${message.id}`).expect(404);
    await a.admin.delete('/chat/messages/abc').expect(404);
  });

  it('a student cannot delete, not even her own message', async () => {
    const message = await send(a.students[0], 'נשארת');
    t.broadcasts.length = 0;
    await a.students[0].delete(`/chat/messages/${message.id}`).expect(403);
    await a.students[1].delete(`/chat/messages/${message.id}`).expect(403);
    assert.equal(t.broadcasts.length, 0);
    assert.ok((await bodies(a.students[0])).includes('נשארת'));
  });
});

describe('Realtime', () => {
  const env = { SUPABASE_URL: 'https://x.supabase.test/', SUPABASE_ANON_KEY: 'anon', SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_s' };

  it('without Supabase the browser gets no configuration and polls', async () => {
    assert.deepEqual((await a.students[0].get('/chat/config').expect(200)).body, { realtime: null });
    assert.equal(createRealtime({}).clientConfig, null);
    assert.equal(createRealtime({ ...env, AUTH_PROVIDER: 'local' }).clientConfig, null);
  });

  it('with Supabase it offers only public values and posts to the private channel', async (ctx) => {
    const realtime = createRealtime(env);
    assert.deepEqual(realtime.clientConfig, { url: 'https://x.supabase.test', anonKey: 'anon' });
    const calls = [];
    ctx.mock.method(globalThis, 'fetch', async (...args) => {
      calls.push(args);
      return { ok: calls.length === 1, status: calls.length === 1 ? 202 : 500 };
    });
    await realtime.broadcast('group:1', 'message', { id: 1 });
    const [url, options] = calls[0];
    assert.equal(url, 'https://x.supabase.test/realtime/v1/api/broadcast/group%3A1/events/message?private=true');
    assert.equal(options.headers.apikey, 'sb_secret_s');
    assert.equal(options.body, '{"id":1}');
    await assert.rejects(realtime.broadcast('group:1', 'message', { id: 2 }));
  });

  // Listening happens inside Supabase, so the policy is checked against a stand-in of its realtime
  // and auth schemas. Everything runs in one transaction and is rolled back.
  it('only members of a group may listen to its channel, and nobody may send', async () => {
    const sql = await readFile(new URL('../supabase/migrations/005_chat.sql', import.meta.url), 'utf8');
    const db = await t.db.connect();
    try {
      await db.query(`begin;
        drop table chat_messages;
        do $$ begin
          if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
          if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
        end $$;
        create schema auth;
        create function auth.uid() returns uuid language sql stable
          as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
        create schema realtime;
        create table realtime.messages (topic text, extension text);
        alter table realtime.messages enable row level security;
        create function realtime.topic() returns text language sql stable
          as $$ select current_setting('test.topic', true) $$;
        grant usage on schema auth, realtime, public to authenticated;
        grant select, insert on realtime.messages to authenticated;
        insert into realtime.messages values ('t', 'broadcast');`);
      await db.query(sql);
      await db.query('set local role authenticated');
      const canListen = async (userId, groupId) => {
        await db.query(`select set_config('test.uid', $1, true), set_config('test.topic', $2, true)`, [userId, `group:${groupId}`]);
        return (await db.query('select 1 from realtime.messages')).rowCount > 0;
      };
      assert.equal(await canListen(a.students[0].id, a.id), true);
      assert.equal(await canListen(a.admin.id, a.id), true);
      assert.equal(await canListen(b.students[0].id, a.id), false);
      assert.equal(await canListen(a.students[0].id, b.id), false);
      assert.equal(await canListen('', a.id), false);
      await canListen(a.students[0].id, a.id);
      await assert.rejects(db.query(`insert into realtime.messages values ('group:x', 'broadcast')`), /row-level security/);
    } finally {
      await db.query('rollback');
      db.release();
    }
  });
});
