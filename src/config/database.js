import pg from 'pg';

import { env } from './env.js';

/**
 * PostgreSQL connection pool configuration.
 *
 * Connection settings are loaded from the validated application environment.
 */
const databaseConfig = {
  host: env.database.host,
  port: env.database.port,
  database: env.database.name,
  user: env.database.user,
  password: env.database.password,
  ssl: env.database.ssl.enabled
    ? {
        rejectUnauthorized: true,
        ...(env.database.ssl.ca && { ca: env.database.ssl.ca }),
      }
    : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
};

/**
 * Shared PostgreSQL connection pool.
 */
export const pool = new pg.Pool(databaseConfig);

// Without this listener, a lost idle connection would terminate the process.
// The pool discards the failed client and opens a new one on the next query.
pool.on('error', (error) => {
  console.error('Idle PostgreSQL connection failed:', error.message);
});

/**
 * Verifies that PostgreSQL accepts connections and queries.
 *
 * @returns {Promise<pg.Pool>}
 */
export async function connectDatabase() {
  try {
    await pool.query('SELECT 1');

    return pool;
  } catch (error) {
    throw new Error('Failed to connect to PostgreSQL.', {
      cause: error,
    });
  }
}

/**
 * Closes the PostgreSQL connection pool.
 *
 * @returns {Promise<void>}
 */
export async function closeDatabase() {
  if (!pool.ending) {
    await pool.end();
  }
}

/**
 * Checks whether PostgreSQL is reachable and can execute queries.
 *
 * @returns {Promise<boolean>}
 */
export async function checkDatabase() {
  try {
    await pool.query('SELECT 1');

    return true;
  } catch {
    return false;
  }
}
