// Stand-in for Supabase Auth, for tests and offline development only.
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { HttpError } from '../lib/errors.js';

export function createLocalAuth({ db, appUrl, log = console.log }) {
  const secret = randomBytes(32);
  const sign = (data) => createHmac('sha256', secret).update(data).digest('base64url');
  const issue = (user, method, ttlSeconds) => {
    const body = Buffer.from(JSON.stringify({ sub: user.id, email: user.email, method, exp: Date.now() / 1000 + ttlSeconds })).toString('base64url');
    return `${body}.${sign(body)}`;
  };
  const read = (token) => {
    const [body, mac] = String(token).split('.');
    if (!mac || mac.length !== sign(body).length || !timingSafeEqual(Buffer.from(mac), Buffer.from(sign(body)))) return null;
    const data = JSON.parse(Buffer.from(body, 'base64url'));
    return data.exp > Date.now() / 1000 ? data : null;
  };
  let ready;
  const init = () => (ready ??= db.query(
    `create table if not exists local_credentials (id uuid primary key, email text unique not null, password_hash text);
     alter table local_credentials enable row level security`,
  ));
  const hash = (pw, salt = randomBytes(16).toString('hex')) => `${salt}:${scryptSync(pw, salt, 32).toString('hex')}`;
  const session = (user) => ({ accessToken: issue(user, 'password', 3600), refreshToken: issue(user, 'refresh', 30 * 86400) });
  const sent = [];

  const sendLink = (user) => {
    const link = `${appUrl}/set-password#access_token=${issue(user, 'invite', 7 * 86400)}&type=invite`;
    sent.push({ email: user.email, link });
    log(`[mail] ${user.email}: ${link}`);
  };

  return {
    sent,
    async createUser(email, password) {
      await init();
      const id = randomUUID();
      await db.query('insert into local_credentials values ($1, $2, $3)', [id, email, hash(password)]);
      return id;
    },
    async invite(email) {
      await init();
      const { rows } = await db.query(
        `insert into local_credentials (id, email) values ($1, $2)
         on conflict (email) do update set email = excluded.email returning id, email`,
        [randomUUID(), email],
      );
      sendLink(rows[0]);
      return { userId: rows[0].id };
    },
    async resend(email) {
      await this.invite(email);
    },
    async login(email, password) {
      await init();
      const { rows } = await db.query('select * from local_credentials where email = $1', [email]);
      const stored = rows[0]?.password_hash;
      if (!stored || hash(password, stored.split(':')[0]) !== stored) throw new HttpError(401, 'מייל או סיסמה שגויים');
      return session(rows[0]);
    },
    async refresh(token) {
      const data = read(token);
      if (data?.method !== 'refresh') throw new HttpError(401, 'צריך להתחבר מחדש');
      return session({ id: data.sub, email: data.email });
    },
    async verify(token) {
      const data = read(token);
      return data && data.method !== 'refresh' ? { userId: data.sub, email: data.email, method: data.method } : null;
    },
    async setPassword(userId, password) {
      await db.query('update local_credentials set password_hash = $2 where id = $1', [userId, hash(password)]);
    },
  };
}
