import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { api, ApiError } from '../packages/api-client/src/index.ts';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

test('returns data from a successful API response', async () => {
  globalThis.fetch = async () => globalThis.Response.json({ success: true, data: { id: '1' }, message: 'success' });
  assert.deepEqual(await api('/me'), { id: '1' });
});

test('preserves business error code and HTTP status', async () => {
  globalThis.fetch = async () => globalThis.Response.json({ success: false, data: null, message: 'Forbidden', code: 'FORBIDDEN' }, { status: 403 });
  await assert.rejects(api('/users'), (error) => error instanceof ApiError && error.code === 'FORBIDDEN' && error.status === 403);
});

test('reports invalid and unavailable responses', async () => {
  globalThis.fetch = async () => new globalThis.Response('<html>error</html>', { status: 502 });
  await assert.rejects(api('/users'), (error) => error instanceof ApiError && error.code === 'INVALID_RESPONSE' && error.status === 502);
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(api('/users'), (error) => error instanceof ApiError && error.code === 'NETWORK_ERROR' && error.status === 0);
});
