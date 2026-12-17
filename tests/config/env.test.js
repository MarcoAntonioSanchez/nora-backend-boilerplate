import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

/**
 * Executes env.js in an isolated Node.js process.
 *
 * The test environment uses dummy credentials. No real secrets are exposed.
 *
 * @param {{ ssl: string, ca?: string }} tls
 * @param {string} [corsOrigins]
 * @param {Record<string, string>} [extraEnv]
 */
function loadProductionEnvironment(tls, corsOrigins = 'https://example.com', extraEnv = {}) {
  return spawnSync(
    process.execPath,
    ['--input-type=module', '-e', "import('./src/config/env.js')"],
    {
      encoding: 'utf8',
      env: {
        ...process.env,

        NODE_ENV: 'production',
        HOST: '127.0.0.1',
        PORT: '3000',

        DB_HOST: 'localhost',
        DB_PORT: '5432',
        DB_NAME: 'NORA_Test',
        DB_USER: 'nora_test',
        DB_PASSWORD: 'test-password',

        DB_SSL: tls.ssl,
        DB_SSL_CA: tls.ca ?? '',

        AUTH_USERNAME: 'test-user',
        AUTH_PASSWORD_HASH: '$argon2id$test',
        JWT_SECRET: 'test-secret-with-at-least-32-characters',
        JWT_EXPIRES_IN: '15m',

        CORS_ORIGINS: corsOrigins,
        ...extraEnv,
      },
    },
  );
}

test('allows secure database TLS configuration in production', () => {
  const result = loadProductionEnvironment({ ssl: 'true' });

  assert.equal(result.status, 0, result.stderr);
});

test('rejects disabled database encryption in production', () => {
  const result = loadProductionEnvironment({ ssl: 'false' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DB_SSL must be true in production/);
});

test('accepts a PEM certificate authority with escaped line breaks', () => {
  const result = loadProductionEnvironment({
    ssl: 'true',
    ca: '-----BEGIN CERTIFICATE-----\\ntest\\n-----END CERTIFICATE-----',
  });

  assert.equal(result.status, 0, result.stderr);
});

test('rejects a certificate authority that is not PEM', () => {
  const result = loadProductionEnvironment({ ssl: 'true', ca: '/etc/ssl/ca.pem' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /DB_SSL_CA must be a PEM certificate/);
});

test('rejects HTTP CORS origins in production', () => {
  const result = loadProductionEnvironment({ ssl: 'true' }, 'http://example.com');

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /CORS origin must use HTTPS in production/);
});

test('allows an empty CORS configuration in production', () => {
  const result = loadProductionEnvironment({ ssl: 'true' }, '');

  assert.equal(result.status, 0, result.stderr);
});

test('rejects trusting every address as a proxy', () => {
  for (const trustProxy of ['0.0.0.0/0', '127.0.0.1,::/0', '']) {
    const result = loadProductionEnvironment({ ssl: 'true' }, '', { TRUST_PROXY: trustProxy });

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /TRUST_PROXY must be/);
  }
});
