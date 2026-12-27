import pg from 'pg';

// DATE columns come back as plain 'YYYY-MM-DD' strings, so no time zone can shift them.
pg.types.setTypeParser(1082, (v) => v);

export function createDb(connectionString) {
  const local = !connectionString || /localhost|127\.0\.0\.1/.test(connectionString);
  const pool = new pg.Pool({
    connectionString,
    max: 5,
    connectionTimeoutMillis: 5000,
    // Set DATABASE_CA_CERT (Supabase dashboard > Database > SSL) to verify the server certificate.
    ssl: local ? false : process.env.DATABASE_CA_CERT ? { ca: process.env.DATABASE_CA_CERT } : { rejectUnauthorized: false },
  });
  pool.on('error', (err) => console.error('database pool error', err.message));
  return pool;
}
