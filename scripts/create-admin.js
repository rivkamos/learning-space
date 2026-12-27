// Usage: ADMIN_PASSWORD=... npm run create-admin -- admin@example.com
import { createDeps } from '../server/config.js';
import * as v from '../server/lib/validate.js';

const email = v.email(process.argv[2]);
const password = v.password(process.env.ADMIN_PASSWORD);
const { db, auth } = createDeps();
const id = await auth.createUser(email, password);
await db.query(`insert into profiles (id, email, role, is_system_admin, joined_at) values ($1, $2, 'student', true, now())`, [id, email]);
await db.end();
console.log(`System admin created: ${email}`);
