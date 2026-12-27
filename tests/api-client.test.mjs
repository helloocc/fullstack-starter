import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { api, ApiError, createApiClient } from '../packages/api-client/src/index.ts';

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

test('custom transport works without browser APIs and reads current credentials', async (t) => {
  for (const name of ['fetch', 'Headers', 'FormData', 'URL']) t.mock.property(globalThis, name, undefined);
  let cookie = 'first';
  const requests = [];
  const client = createApiClient({
    baseUrl: 'https://api.example.com/',
    getAuthHeaders: async () => ({ Cookie: cookie }),
    transport: async (request) => {
      requests.push(request);
      return { status: 200, body: { success: true, data: 42 } };
    },
  });
  assert.equal(await client('/users?page=2'), 42);
  cookie = 'second';
  await client('/me', { method: 'PUT', body: '{}' });
  await client('/me', { headers: { COOKIE: 'override' } });
  assert.equal(requests[0].url, 'https://api.example.com/api/v1/users?page=2');
  assert.deepEqual(requests.map(request => request.headers.cookie), ['first', 'second', 'override']);
  assert.equal(requests[1].headers['content-type'], 'application/json');
  for (const path of ['https://other.example', '//other.example', '/%2e%2e/me', '/a/../../me']) {
    await assert.rejects(client(path), TypeError);
  }
  assert.equal(requests.length, 3);
});

test('custom transport preserves authentication failures, malformed responses and cancellation', async () => {
  const client = createApiClient({
    baseUrl: 'https://api.example.com',
    transport: async () => {
      if (result instanceof Error) throw result;
      return result;
    },
  });
  let result;
  for (const [status, code] of [[401, 'UNAUTHENTICATED'], [403, 'FORBIDDEN']]) {
    result = { status, body: { success: false, code } };
    await assert.rejects(client('/me'), { status, code });
  }
  result = { status: 502, body: null };
  await assert.rejects(client('/me'), { status: 502, code: 'INVALID_RESPONSE' });
  result = new Error('offline');
  await assert.rejects(client('/me'), { status: 0, code: 'NETWORK_ERROR' });
  result.name = 'AbortError';
  await assert.rejects(client('/me'), error => error === result);
});

test('Admin keeps same-origin credentials, form boundaries and cancellation signal', async () => {
  const body = new globalThis.FormData();
  const { signal } = new globalThis.AbortController();
  globalThis.fetch = async (url, options) => {
    assert.equal(url, '/api/v1/me');
    assert.equal(options.credentials, 'same-origin');
    assert.equal(options.signal, signal);
    assert.equal(options.body, body);
    assert.equal(options.headers.has('content-type'), false);
    return globalThis.Response.json({ success: true, data: null });
  };
  await api('/me', { method: 'PUT', body, signal });
});
