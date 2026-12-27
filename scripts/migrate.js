import { createDb } from '../server/lib/db.js';
import { migrate } from '../server/lib/migrate.js';

const db = createDb(process.env.DATABASE_URL);
await migrate(db);
await db.end();
console.log('Database is up to date.');
