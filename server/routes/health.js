import { Router } from 'express';

export default ({ db }) => Router().get('/', async (req, res) => {
  try {
    await db.query('select 1');
    res.json({ server: 'ok', database: 'ok' });
  } catch (err) {
    console.error('health:', err.message);
    res.status(503).json({ server: 'ok', database: 'unavailable' });
  }
});
