import { readdir, readFile } from 'node:fs/promises';

const dir = new URL('../../supabase/migrations/', import.meta.url);

export async function migrate(db) {
  const client = await db.connect();
  try {
    await client.query('create table if not exists schema_migrations (name text primary key)');
    await client.query('alter table schema_migrations enable row level security');
    const done = new Set((await client.query('select name from schema_migrations')).rows.map((r) => r.name));
    for (const name of (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort()) {
      if (done.has(name)) continue;
      await client.query('begin');
      try {
        await client.query(await readFile(new URL(name, dir), 'utf8'));
        await client.query('insert into schema_migrations (name) values ($1)', [name]);
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
  } finally {
    client.release();
  }
}
