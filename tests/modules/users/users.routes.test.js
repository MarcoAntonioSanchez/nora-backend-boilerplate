import assert from 'node:assert/strict';
import { after, mock, test } from 'node:test';

import Fastify from 'fastify';
import argon2 from 'argon2';

// Configure isolated test credentials.
const testPassword = 'NORA-test-password';
const testPasswordHash = await argon2.hash(testPassword);

Object.assign(process.env, {
  NODE_ENV: 'test',
  DB_HOST: 'localhost',
  DB_NAME: 'NORA_Test',
  DB_USER: 'nora_test',
  DB_PASSWORD: 'test-only-password',
  AUTH_USERNAME: 'nora-test',
  AUTH_PASSWORD_HASH: testPasswordHash,
  JWT_SECRET: 'nora-test-jwt-secret-with-more-than-32-characters',
});

// Import application modules after configuring the test environment.
const [{ default: authenticationPlugin }, { default: usersRoutes }, { usersRepository }] =
  await Promise.all([
    import('../../../src/plugins/authentication.js'),
    import('../../../src/modules/users/routes/users.routes.js'),
    import('../../../src/modules/users/repositories/users.repository.js'),
  ]);

// Build an isolated Fastify application without a database connection.
const app = Fastify({
  logger: false,
});

await app.register(authenticationPlugin);
await app.register(usersRoutes);
await app.ready();

// Generate a valid access token for protected endpoints.
const accessToken = app.jwt.sign({
  sub: 'nora-test',
  accountType: 'technical',
});

// Generate valid access tokens for individual user accounts.
const adminAccessToken = app.jwt.sign({
  sub: '1',
  username: 'raven.admin',
  displayName: 'Raven',
  role: 'admin',
  accountType: 'user',
});

const userAccessToken = app.jwt.sign({
  sub: '2',
  username: 'raven.user',
  displayName: 'User',
  role: 'user',
  accountType: 'user',
});

// Mock repository responses to avoid database dependencies.
const createUserRecord = mock.method(usersRepository, 'createUserRecord', async (userData) => {
  if (userData.email === 'duplicate@example.com') {
    const error = new Error('A user with this email already exists.');
    error.code = 'DUPLICATE_USER_EMAIL';

    throw error;
  }

  return {
    id: 1,
    username: userData.username,
    name: userData.name,
    email: userData.email,
    role: userData.role,
    created_at: new Date('2026-11-05T12:00:00.000Z'),
  };
});

// Close the test application after all tests finish.
after(async () => {
  await app.close();
});

const validUser = {
  username: 'Test.User',
  name: 'Test User',
  email: 'test@example.com',
  password: 'initial-password',
};

function requestUserCreation(token, payload) {
  return app.inject({
    method: 'POST',
    url: '/users',
    headers: token ? { authorization: `Bearer ${token}` } : {},
    payload,
  });
}

test('rejects user creation without an access token', async () => {
  const response = await requestUserCreation(null, validUser);

  assert.equal(response.statusCode, 401);
});

test('rejects invalid user creation payloads', async () => {
  for (const invalid of [
    { name: 'A' },
    { email: 'invalid-email' },
    { username: 'with spaces' },
    { password: 'short' },
    { password: undefined },
    { role: 'unknown' },
  ]) {
    const response = await requestUserCreation(accessToken, { ...validUser, ...invalid });

    assert.equal(response.statusCode, 400, JSON.stringify(invalid));
  }
});

test('creates a user with the default role from an admin account', async () => {
  const response = await requestUserCreation(adminAccessToken, validUser);

  assert.equal(response.statusCode, 201);

  assert.deepEqual(response.json(), {
    message: 'User created successfully.',
    data: {
      id: 1,
      username: 'test.user',
      name: 'Test User',
      email: 'test@example.com',
      role: 'user',
      created_at: '2026-11-05T12:00:00.000Z',
    },
  });
});

test('stores the password only as an Argon2id hash', async () => {
  await requestUserCreation(adminAccessToken, validUser);

  const [record] = createUserRecord.mock.calls.at(-1).arguments;

  assert.equal(record.password, undefined);
  assert.match(record.passwordHash, /^\$argon2id\$/);
  assert.equal(await argon2.verify(record.passwordHash, validUser.password), true);
});

test('allows only the technical account to create administrators', async () => {
  const admin = { ...validUser, role: 'admin' };

  const technicalResponse = await requestUserCreation(accessToken, admin);

  assert.equal(technicalResponse.statusCode, 201);
  assert.equal(technicalResponse.json().data.role, 'admin');

  assert.equal((await requestUserCreation(adminAccessToken, admin)).statusCode, 403);
});

test('rejects user creation from an account with the default role', async () => {
  const response = await requestUserCreation(userAccessToken, validUser);

  assert.equal(response.statusCode, 403);
});

test('rejects user creation with a duplicate email', async () => {
  const response = await requestUserCreation(accessToken, {
    ...validUser,
    email: 'duplicate@example.com',
  });

  assert.equal(response.statusCode, 409);
  assert.equal(response.json().message, 'A user with this email already exists.');
});

test('rejects the username of the technical account', async () => {
  const response = await requestUserCreation(accessToken, { ...validUser, username: 'NORA-Test' });

  assert.equal(response.statusCode, 409);
});
