import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';

import argon2 from 'argon2';
import pg from 'pg';

/**
 * Runs NORA against a real PostgreSQL server.
 *
 * TEST_DATABASE_URL must point to a disposable server with an administrator role.
 * The suite creates its own database and login role and removes them when it finishes.
 */
const adminUrl = process.env.TEST_DATABASE_URL;
const options = { skip: adminUrl ? false : 'TEST_DATABASE_URL is not configured.' };

const suffix = randomBytes(4).toString('hex');
const databaseName = `nora_test_${suffix}`;
const loginRole = `nora_test_${suffix}`;
const rolePassword = randomBytes(16).toString('hex');
const migrationsUrl = new URL('../../database/migrations/', import.meta.url);
const technicalPassword = 'NORA-test-password';
const userPassword = 'NORA-admin-test-password';

let admin;
let app;
let createdAppRole = false;

async function withOwner(callback) {
  const url = new URL(adminUrl);
  url.pathname = `/${databaseName}`;

  const client = new pg.Client({ connectionString: url.href });
  await client.connect();

  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

async function applyMigrations(client) {
  const files = (await readdir(migrationsUrl)).filter((file) => file.endsWith('.sql')).sort();

  for (const file of files) {
    await client.query(await readFile(new URL(file, migrationsUrl), 'utf8'));
  }
}

async function login(username, password) {
  return app.inject({ method: 'POST', url: '/auth/login', payload: { username, password } });
}

before(async () => {
  if (!adminUrl) return;

  admin = new pg.Client({ connectionString: adminUrl });
  await admin.connect();

  const { rowCount } = await admin.query("SELECT 1 FROM pg_roles WHERE rolname = 'nora_app'");

  if (rowCount === 0) {
    await admin.query('CREATE ROLE nora_app NOLOGIN');
    createdAppRole = true;
  }

  await admin.query(`CREATE DATABASE ${databaseName}`);
  await admin.query(`CREATE ROLE ${loginRole} LOGIN PASSWORD '${rolePassword}' IN ROLE nora_app`);

  const passwordHash = await argon2.hash(userPassword);

  await withOwner(async (client) => {
    // Applied twice to verify that migrations are idempotent.
    await applyMigrations(client);
    await applyMigrations(client);

    await client.query(
      `INSERT INTO auth_users (username, display_name, password_hash, role, is_active)
       VALUES ('raven.admin', 'Raven', $1, 'admin', TRUE),
              ('raven.inactive', 'Inactive', $1, 'patrouler', FALSE)`,
      [passwordHash],
    );
  });

  const { hostname, port } = new URL(adminUrl);

  Object.assign(process.env, {
    NODE_ENV: 'test',
    DB_HOST: hostname,
    DB_PORT: port || '5432',
    DB_NAME: databaseName,
    DB_USER: loginRole,
    DB_PASSWORD: rolePassword,
    DB_SSL: 'false',
    AUTH_USERNAME: 'nora-test',
    AUTH_PASSWORD_HASH: await argon2.hash(technicalPassword),
    JWT_SECRET: 'nora-test-jwt-secret-with-more-than-32-characters',
  });

  const { buildApp } = await import('../../src/app.js');

  app = buildApp();
  await app.ready();
});

after(async () => {
  await app?.close();

  if (!admin) return;

  await admin.query(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`);
  await admin.query(`DROP ROLE IF EXISTS ${loginRole}`);

  if (createdAppRole) {
    await admin.query('DROP ROLE nora_app');
  }

  await admin.end();
});

test('reports a connected database', options, async () => {
  const response = await app.inject({ method: 'GET', url: '/health' });

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'ok', database: 'connected' });
});

test('authenticates an individual account stored in PostgreSQL', options, async () => {
  const response = await login('RAVEN.ADMIN', userPassword);

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json().data.user, {
    id: 1,
    username: 'raven.admin',
    displayName: 'Raven',
    role: 'admin',
  });
});

test('rejects inactive and unknown accounts', options, async () => {
  assert.equal((await login('raven.inactive', userPassword)).statusCode, 401);
  assert.equal((await login('raven.unknown', userPassword)).statusCode, 401);
});

test('creates a user and rejects the same email in different case', options, async () => {
  const { accessToken } = (await login('nora-test', technicalPassword)).json().data;

  const createUser = (email) =>
    app.inject({
      method: 'POST',
      url: '/users',
      headers: { authorization: `Bearer ${accessToken}` },
      payload: { name: "Ana O'Neil", email },
    });

  const created = await createUser('Ana@example.com');

  assert.equal(created.statusCode, 201);

  const { data } = created.json();

  assert.equal(data.id, 1);
  assert.equal(data.name, "Ana O'Neil");
  assert.equal(data.email, 'Ana@example.com');
  assert.ok(!Number.isNaN(Date.parse(data.created_at)));

  assert.equal((await createUser('ana@example.com')).statusCode, 409);
});

test('grants the application role only the required permissions', options, async () => {
  const { pool } = await import('../../src/config/database.js');

  for (const statement of [
    'DELETE FROM users',
    "UPDATE auth_users SET role = 'admin'",
    'DROP TABLE users',
    'CREATE TABLE intruder (id INTEGER)',
  ]) {
    // 42501: insufficient_privilege.
    await assert.rejects(pool.query(statement), { code: '42501' }, statement);
  }
});
