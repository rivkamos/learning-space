import { Router } from 'express';
import { HttpError } from '../lib/errors.js';
import * as v from '../lib/validate.js';

const PAGE = 100;
const MAX_REFRESH = 500;
const topicOf = (groupId) => `group:${groupId}`;

// Members are known only by email, so the part before the @ serves as the name.
const view = (m) => ({
  id: Number(m.id),
  authorId: m.author_id,
  author: m.email.split('@')[0],
  body: m.body,
  createdAt: m.created_at,
});

function messageId(value) {
  if (!/^\d{1,15}$/.test(value)) throw new HttpError(404, 'ההודעה לא נמצאה');
  return Number(value);
}

export default ({ db, realtime, now, requireMember, requireGroupAdmin }) => {
  const router = Router();

  // The message is already saved (or deleted), so a Realtime failure must not fail the request.
  // Awaited because a serverless function may be frozen once it has answered.
  async function publish(groupId, event, payload) {
    try {
      await realtime.broadcast(topicOf(groupId), event, payload);
    } catch (err) {
      console.error('chat broadcast:', err.message);
    }
  }

  router.get('/config', requireMember, (req, res) => {
    const config = realtime.clientConfig;
    res.json({ realtime: config ? { ...config, topic: topicOf(req.user.groupId) } : null });
  });

  // Oldest first. No query: the latest page. before=<id>: the page preceding it.
  // from=<id>: everything from it on, for a browser to bring what it shows up to date.
  router.get('/messages', requireMember, async (req, res) => {
    const { before, from } = req.query;
    const params = [req.user.groupId];
    let where = 'm.group_id = $1';
    if (before !== undefined) where += ` and m.id < $${params.push(messageId(before))}`;
    if (from !== undefined) where += ` and m.id >= $${params.push(messageId(from))}`;
    const limit = from === undefined ? PAGE : MAX_REFRESH;
    const { rows } = await db.query(
      `select m.*, p.email from chat_messages m join profiles p on p.id = m.author_id
       where ${where} order by m.id desc limit ${limit + 1}`,
      params,
    );
    res.json({ messages: rows.slice(0, limit).reverse().map(view), hasMore: rows.length > limit });
  });

  router.post('/messages', requireMember, async (req, res) => {
    const body = v.text(req.body.body, 'הודעה', { max: 2000 });
    if (body.includes('\0')) throw new HttpError(400, 'ההודעה מכילה תו לא חוקי');
    const { rows } = await db.query(
      'insert into chat_messages (group_id, author_id, body, created_at) values ($1, $2, $3, $4) returning *',
      [req.user.groupId, req.user.id, body, now()],
    );
    const message = view({ ...rows[0], email: req.user.email });
    await publish(req.user.groupId, 'message', message);
    res.status(201).json(message);
  });

  router.delete('/messages/:id', requireGroupAdmin, async (req, res) => {
    const id = messageId(req.params.id);
    const { rowCount } = await db.query('delete from chat_messages where id = $1 and group_id = $2', [id, req.user.groupId]);
    if (!rowCount) throw new HttpError(404, 'ההודעה לא נמצאה');
    await publish(req.user.groupId, 'delete', { id });
    res.status(204).end();
  });

  return router;
};
