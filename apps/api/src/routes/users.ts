import { Hono } from 'hono';
import { db } from '@starter/db';
import { auth } from '@starter/auth';
import { audit } from '@starter/audit';
import { accessFor } from '@starter/rbac';
import { fail, ok, PERMISSIONS } from '@starter/shared';
import { roleIdsInput, userInput, userUpdateInput } from '@starter/validators';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth, requirePermission } from '../middleware.ts';
import { isLastActiveSuperAdmin, pagination, parse } from '../http.ts';
import { createUser, deleteUser, listUsers, setUserRoles, updateUser } from '../services/users.ts';

export const userRoutes = new Hono<ApiEnv>();
userRoutes.get('/users', requireAuth, requirePermission(PERMISSIONS.users.read), async (c) => {
  const parsed = pagination(c.req.url);
  if (!parsed.success) return c.json(fail('Invalid pagination', 'VALIDATION_ERROR'), 400);
  const { page, size, search } = parsed.data;
  const status = new URL(c.req.url).searchParams.get('status');
  if (status && !['active', 'disabled'].includes(status)) return c.json(fail('Invalid status', 'VALIDATION_ERROR'), 400);
  return c.json(ok(await listUsers(page, size, search, status)));
});
userRoutes.post('/users', requireAuth, requirePermission(PERMISSIONS.users.create), async (c) => {
  const parsed = await parse(c.req, userInput);
  if (!parsed.success) return c.json(fail('Invalid user', 'VALIDATION_ERROR'), 400);
  if (await db.user.findFirst({ where: { OR: [{ email: parsed.data.email }, ...(parsed.data.username ? [{ username: parsed.data.username }] : [])] } })) return c.json(fail('Email or username already exists', 'CONFLICT'), 409);
  return c.json(ok(await createUser(parsed.data, c.get('userId'))), 201);
});
userRoutes.put('/users/:id', requireAuth, requirePermission(PERMISSIONS.users.update), async (c) => {
  const parsed = await parse(c.req, userUpdateInput);
  if (!parsed.success) return c.json(fail('Invalid user', 'VALIDATION_ERROR'), 400);
  const id = c.req.param('id');
  if ((await accessFor(id)).isSuperAdmin && !(await accessFor(c.get('userId'))).isSuperAdmin) return c.json(fail('Super Admin required', 'FORBIDDEN'), 403);
  if (parsed.data.disabled && await isLastActiveSuperAdmin(id)) return c.json(fail('Cannot disable the last Super Admin', 'CONFLICT'), 409);
  return c.json(ok(await updateUser(id, parsed.data, c.get('userId'))));
});
userRoutes.put('/users/:id/roles', requireAuth, requirePermission(PERMISSIONS.users.update), async (c) => {
  const parsed = await parse(c.req, roleIdsInput);
  if (!parsed.success) return c.json(fail('Invalid roles', 'VALIDATION_ERROR'), 400);
  const userId = c.req.param('id');
  const selectedRoles = await db.role.findMany({ where: { id: { in: parsed.data.roleIds } }, include: { permissions: { include: { permission: true } } } });
  if (selectedRoles.length !== new Set(parsed.data.roleIds).size) return c.json(fail('Unknown role', 'VALIDATION_ERROR'), 400);
  const existing = await accessFor(userId);
  const access = c.get('access');
  if ((selectedRoles.some((role) => role.key === 'super_admin') || existing.isSuperAdmin) && !access.isSuperAdmin) return c.json(fail('Super Admin required', 'FORBIDDEN'), 403);
  if (!access.isSuperAdmin && selectedRoles.some((role) => role.permissions.some(({ permission }) => !access.permissions.includes(permission.key)))) return c.json(fail('Cannot assign roles with permissions you do not have', 'FORBIDDEN'), 403);
  if (existing.isSuperAdmin && !selectedRoles.some((role) => role.key === 'super_admin') && await isLastActiveSuperAdmin(userId)) return c.json(fail('Cannot remove the last Super Admin', 'CONFLICT'), 409);
  await setUserRoles(userId, parsed.data.roleIds, c.get('userId'));
  return c.json(ok(null));
});
userRoutes.post('/users/:id/password-reset', requireAuth, requirePermission(PERMISSIONS.users.update), async (c) => {
  const id = c.req.param('id');
  const target = await db.user.findUnique({ where: { id }, select: { id: true, email: true } });
  if (!target) return c.json(fail('User not found', 'NOT_FOUND'), 404);
  if ((await accessFor(id)).isSuperAdmin && !(await accessFor(c.get('userId'))).isSuperAdmin) return c.json(fail('Super Admin required', 'FORBIDDEN'), 403);
  await auth.api.requestPasswordReset({
    body: { email: target.email, redirectTo: `${process.env.BETTER_AUTH_URL ?? 'http://localhost:3000'}/reset-password` },
    headers: c.req.raw.headers,
  });
  await audit({ userId: c.get('userId'), action: 'password_reset_requested', module: 'user', resourceId: id });
  return c.json(ok(null));
});
userRoutes.delete('/users/:id', requireAuth, requirePermission(PERMISSIONS.users.delete), async (c) => {
  const id = c.req.param('id');
  if (id === c.get('userId')) return c.json(fail('Cannot delete yourself', 'FORBIDDEN'), 403);
  if ((await accessFor(id)).isSuperAdmin && !(await accessFor(c.get('userId'))).isSuperAdmin) return c.json(fail('Super Admin required', 'FORBIDDEN'), 403);
  if (await isLastActiveSuperAdmin(id)) return c.json(fail('Cannot delete the last Super Admin', 'CONFLICT'), 409);
  await deleteUser(id, c.get('userId'));
  return c.json(ok(null));
});
