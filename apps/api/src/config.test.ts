import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateApiEnvironment } from '@starter/config';

const valid = {
  DATABASE_URL: 'postgresql://starter:starter@localhost:5432/starter',
  DIRECT_URL: 'postgresql://starter:starter@localhost:5432/starter',
  BETTER_AUTH_SECRET: 'a-random-secret-longer-than-thirty-two-characters',
  BETTER_AUTH_URL: 'http://localhost:3000',
  TRUSTED_ORIGINS: 'http://localhost:3000',
};

test('API config accepts valid local settings', () => {
  assert.deepEqual(validateApiEnvironment(valid), { warnings: [] });
});

test('API config reports missing and malformed settings without printing secrets', () => {
  assert.throws(() => validateApiEnvironment({
    ...valid,
    DATABASE_URL: 'not-a-database-url',
    BETTER_AUTH_SECRET: 'short',
    TRUSTED_ORIGINS: 'https://other.example.com',
    API_PORT: '70000',
  }), (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.match(error.message, /DATABASE_URL/);
    assert.match(error.message, /BETTER_AUTH_SECRET/);
    assert.match(error.message, /TRUSTED_ORIGINS/);
    assert.match(error.message, /API_PORT/);
    assert.doesNotMatch(error.message, /not-a-database-url|short/);
    return true;
  });
});

test('production rejects the example secret and incomplete email configuration', () => {
  assert.throws(() => validateApiEnvironment({
    ...valid,
    NODE_ENV: 'production',
    BETTER_AUTH_SECRET: 'replace-with-at-least-32-random-characters',
    RESEND_API_KEY: 'example-key',
  }), /BETTER_AUTH_SECRET must be changed.*\n- RESEND_API_KEY and EMAIL_FROM must be configured together/s);
  assert.match(validateApiEnvironment({ ...valid, NODE_ENV: 'production' }).warnings[0], /Password reset email is disabled/);
});
