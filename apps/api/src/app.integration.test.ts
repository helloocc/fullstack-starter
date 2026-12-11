import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';

const databaseUrl = process.env.TEST_DATABASE_URL;
const adminEmail = process.env.ADMIN_EMAIL;
const adminPassword = process.env.ADMIN_PASSWORD;
if (databaseUrl && !new URL(databaseUrl).pathname.includes('test')) throw new Error('TEST_DATABASE_URL must point to a dedicated test database');

test('authentication, RBAC, last administrator guard and audit flow', { skip: !databaseUrl || !adminEmail || !adminPassword }, async () => {
  process.env.DATABASE_URL = databaseUrl;
  process.env.BETTER_AUTH_SECRET ||= 'integration-test-secret-at-least-thirty-two-characters';
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3000';
  const { app } = await import('./app.ts');
  const { db } = await import('@starter/db');
  const request = (path: string, init?: RequestInit) => app.request(`http://localhost:3000/api/v1${path}`, init);
  const jsonRequest = (method: string, body: unknown, cookie?: string): RequestInit => ({ method, headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
  const signIn = async (email: string, password: string) => request('/auth/sign-in/email', jsonRequest('POST', { email, password }));
  let createdUserId: string | undefined;

  try {
    const adminLogin = await signIn(adminEmail!, adminPassword!);
    assert.equal(adminLogin.status, 200);
    const adminCookie = adminLogin.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(adminCookie, 'admin session cookie exists');
    const adminHeaders = { Cookie: adminCookie };

    const me = await request('/me', { headers: adminHeaders });
    assert.equal(me.status, 200);
    const adminId = (await me.json()).data.id as string;
    const lastAdmin = await request(`/users/${adminId}`, jsonRequest('PUT', { disabled: true }, adminCookie));
    assert.equal(lastAdmin.status, 409);

    const suffix = randomUUID().slice(0, 8);
    const email = `viewer-${suffix}@example.com`;
    const password = 'integration-password-123';
    const created = await request('/users', jsonRequest('POST', { name: 'Integration Viewer', username: `viewer_${suffix}`, email, password }, adminCookie));
    assert.equal(created.status, 201);
    const userId = (await created.json()).data.id as string;
    createdUserId = userId;
    const roles = await request('/roles', { headers: adminHeaders });
    assert.equal(roles.status, 200);
    const viewer = ((await roles.json()).data as Array<{ id: string; key: string }>).find((role) => role.key === 'viewer');
    assert.ok(viewer);
    const assigned = await request(`/users/${userId}/roles`, jsonRequest('PUT', { roleIds: [viewer.id] }, adminCookie));
    assert.equal(assigned.status, 200);

    const viewerLogin = await signIn(email, password);
    assert.equal(viewerLogin.status, 200);
    const viewerCookie = viewerLogin.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(viewerCookie);
    assert.equal((await request('/me', { headers: { Cookie: viewerCookie } })).status, 200);
    assert.equal((await request('/users', { headers: { Cookie: viewerCookie } })).status, 403);
    assert.equal((await request('/users?page=0', { headers: adminHeaders })).status, 400);

    const disabled = await request(`/users/${userId}`, jsonRequest('PUT', { disabled: true }, adminCookie));
    assert.equal(disabled.status, 200);
    assert.equal((await request('/me', { headers: { Cookie: viewerCookie } })).status, 403);
    assert.equal((await signIn(email, password)).status, 403);

    const audit = await request(`/audit-logs?userId=${adminId}`, { headers: adminHeaders });
    assert.equal(audit.status, 200);
    const actions = (await audit.json()).data.items as Array<{ module: string; action: string; resourceId?: string }>;
    assert.ok(actions.some((item) => item.module === 'user' && item.resourceId === userId));
  } finally {
    if (createdUserId) await db.user.delete({ where: { id: createdUserId } }).catch(() => {});
    await db.$disconnect();
  }
});
