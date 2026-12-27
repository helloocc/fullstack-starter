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
  let operatorId: string | undefined;
  const createdRoleIds: string[] = [];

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

    const permissionRows = await db.permission.findMany();
    const allowedPermissions = permissionRows.filter((permission) => ['role:read', 'role:update', 'user:read', 'user:update'].includes(permission.key));
    const forbiddenPermission = permissionRows.find((permission) => permission.key === 'user:delete');
    assert.ok(forbiddenPermission);
    const operatorRole = await db.role.create({ data: { key: `operator_${suffix}`, name: 'Test operator' } });
    createdRoleIds.push(operatorRole.id);
    const privilegedRole = await db.role.create({ data: { key: `privileged_${suffix}`, name: 'Test privileged' } });
    createdRoleIds.push(privilegedRole.id);
    assert.equal((await request(`/roles/${operatorRole.id}/permissions`, jsonRequest('PUT', { permissionIds: allowedPermissions.map((permission) => permission.id) }, adminCookie))).status, 200);
    assert.equal((await request(`/roles/${privilegedRole.id}/permissions`, jsonRequest('PUT', { permissionIds: [forbiddenPermission.id] }, adminCookie))).status, 200);
    const operatorEmail = `operator-${suffix}@example.com`;
    const operatorCreated = await request('/users', jsonRequest('POST', { name: 'Test operator', username: `operator_${suffix}`, email: operatorEmail, password }, adminCookie));
    assert.equal(operatorCreated.status, 201);
    operatorId = (await operatorCreated.json()).data.id as string;
    assert.equal((await request(`/users/${operatorId}/roles`, jsonRequest('PUT', { roleIds: [operatorRole.id] }, adminCookie))).status, 200);
    const operatorLogin = await signIn(operatorEmail, password);
    assert.equal(operatorLogin.status, 200);
    const operatorCookie = operatorLogin.headers.get('set-cookie')?.split(';', 1)[0];
    assert.ok(operatorCookie);

    const deniedPermission = await request(`/roles/${operatorRole.id}/permissions`, jsonRequest('PUT', { permissionIds: [...allowedPermissions.map((permission) => permission.id), forbiddenPermission.id] }, operatorCookie));
    assert.equal(deniedPermission.status, 403, 'operator cannot grant itself a missing permission');
    assert.equal(await db.rolePermission.count({ where: { roleId: operatorRole.id, permissionId: forbiddenPermission.id } }), 0);
    for (const targetId of [operatorId, userId]) {
      assert.equal((await request(`/users/${targetId}/roles`, jsonRequest('PUT', { roleIds: [privilegedRole.id] }, operatorCookie))).status, 403, 'operator cannot assign a stronger role');
    }
    assert.equal(await db.userRole.count({ where: { roleId: privilegedRole.id } }), 0);
    assert.equal((await request(`/users/${userId}/roles`, jsonRequest('PUT', { roleIds: [operatorRole.id] }, operatorCookie))).status, 200, 'operator can grant permissions within its scope');
    assert.equal((await request(`/roles/${privilegedRole.id}/permissions`, jsonRequest('PUT', { permissionIds: [allowedPermissions[0].id] }, operatorCookie))).status, 200);
    const unknownPermission = await request(`/roles/${operatorRole.id}/permissions`, jsonRequest('PUT', { permissionIds: [randomUUID()] }, adminCookie));
    assert.equal(unknownPermission.status, 400);
    assert.equal(await db.rolePermission.count({ where: { roleId: operatorRole.id } }), allowedPermissions.length);

    const disabled = await request(`/users/${userId}`, jsonRequest('PUT', { disabled: true }, adminCookie));
    assert.equal(disabled.status, 200);
    assert.equal((await request('/me', { headers: { Cookie: viewerCookie } })).status, 403);
    assert.equal((await signIn(email, password)).status, 403);

    const audit = await request(`/audit-logs?userId=${adminId}`, { headers: adminHeaders });
    assert.equal(audit.status, 200);
    const actions = (await audit.json()).data.items as Array<{ module: string; action: string; resourceId?: string }>;
    assert.ok(actions.some((item) => item.module === 'user' && item.resourceId === userId));
  } finally {
    if (operatorId) await db.user.delete({ where: { id: operatorId } }).catch(() => {});
    if (createdUserId) await db.user.delete({ where: { id: createdUserId } }).catch(() => {});
    if (createdRoleIds.length) await db.role.deleteMany({ where: { id: { in: createdRoleIds } } });
    await db.$disconnect();
  }
});
