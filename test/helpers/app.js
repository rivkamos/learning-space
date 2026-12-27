// Tests talk to the server only through its API, against a real PostgreSQL database.
// TEST_DATABASE_URL must point at a disposable database: its public schema is wiped.
import request from 'supertest';
import { createApp } from '../../server/app.js';
import { createDb } from '../../server/lib/db.js';
import { migrate } from '../../server/lib/migrate.js';
import { createLocalAuth } from '../../server/auth/local.js';

export const PASSWORD = 'test-password-1';

export async function startApp() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Set TEST_DATABASE_URL to a disposable database');
  const db = createDb(url);
  await db.query('drop schema public cascade; create schema public');
  await migrate(db);
  const auth = createLocalAuth({ db, appUrl: 'http://app.test', log: () => {} });
  const clock = { time: new Date() };
  const broadcasts = [];
  const realtime = { async broadcast(topic, event, payload) { broadcasts.push({ topic, event, payload }); } };
  const app = createApp({ db, auth, realtime, now: () => clock.time });
  const api = request(app);

  const as = (token) => Object.fromEntries(['get', 'post', 'patch', 'put', 'delete'].map(
    (m) => [m, (path) => api[m](`/api${path}`).set('Authorization', `Bearer ${token}`)],
  ));

  let root;
  function systemAdmin() {
    return (root ??= createSystemAdmin());
  }

  async function createSystemAdmin() {
    const email = 'system@example.com';
    const id = await auth.createUser(email, PASSWORD);
    await db.query(`insert into profiles (id, email, role, is_system_admin, joined_at) values ($1, $2, 'student', true, now())`, [id, email]);
    return login(email);
  }

  async function login(email, password = PASSWORD) {
    const res = await api.post('/api/auth/login').send({ email, password }).expect(200);
    return as(res.body.accessToken);
  }

  /** Follows the emailed link, chooses a password and returns a signed-in client. */
  async function join(email) {
    const mail = auth.sent.findLast((m) => m.email === email);
    const token = new URLSearchParams(new URL(mail.link).hash.slice(1)).get('access_token');
    const res = await api.post('/api/auth/set-password').send({ token, password: PASSWORD }).expect(200);
    const client = as(res.body.accessToken);
    client.id = (await client.get('/auth/me')).body.id;
    return client;
  }

  /** A group with a joined group admin and joined students. */
  async function group(prefix, studentCount = 2) {
    const root = await systemAdmin();
    const adminEmail = `${prefix}-admin@example.com`;
    const { body } = await root.post('/admin/groups').send({ name: prefix, adminEmail }).expect(201);
    const admin = await join(adminEmail);
    const emails = Array.from({ length: studentCount }, (_, i) => `${prefix}-${i}@example.com`);
    if (emails.length) await admin.post('/students').send({ emails }).expect(200);
    const students = [];
    for (const email of emails) students.push(await join(email));
    return { id: body.id, admin, students };
  }

  return { api, db, auth, clock, broadcasts, as, login, join, systemAdmin, group, stop: () => db.end() };
}
