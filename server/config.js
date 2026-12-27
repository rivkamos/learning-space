import { createDb } from './lib/db.js';
import { createRealtime } from './lib/realtime.js';
import { createLocalAuth } from './auth/local.js';
import { createSupabaseAuth } from './auth/supabase.js';

export function createDeps(env = process.env) {
  const appUrl = env.APP_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : 'http://localhost:5173');
  const db = createDb(env.DATABASE_URL);
  let auth;
  if (env.AUTH_PROVIDER === 'local') {
    if (env.VERCEL || env.NODE_ENV === 'production') throw new Error('AUTH_PROVIDER=local is for development only');
    auth = createLocalAuth({ db, appUrl });
  } else {
    for (const key of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY']) {
      if (!env[key]) throw new Error(`Missing environment variable ${key}`);
    }
    auth = createSupabaseAuth({ url: env.SUPABASE_URL, anonKey: env.SUPABASE_ANON_KEY, serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY, appUrl });
  }
  return { db, auth, realtime: createRealtime(env), now: () => new Date() };
}
