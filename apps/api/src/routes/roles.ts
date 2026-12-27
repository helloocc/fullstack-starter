import { Hono } from 'hono';
import { db } from '@starter/db';
import { fail, ok, PERMISSIONS } from '@starter/shared';
import { permissionIdsInput, roleInput } from '@starter/validators';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth, requirePermission } from '../middleware.ts';
import { parse } from '../http.ts';
import { createRole, deleteRole, listRoles, setRolePermissions, updateRole } from '../services/roles.ts';

export const roleRoutes = new Hono<ApiEnv>();
roleRoutes.get('/roles', requireAuth, requirePermission(PERMISSIONS.roles.read), async (c) => c.json(ok(await listRoles())));
roleRoutes.post('/roles', requireAuth, requirePermission(PERMISSIONS.roles.create), async (c) => {
  const parsed = await parse(c.req, roleInput);
  if (!parsed.success) return c.json(fail('Invalid role', 'VALIDATION_ERROR'), 400);
  if (['super_admin', 'admin', 'editor', 'viewer'].includes(parsed.data.key)) return c.json(fail('Reserved role key', 'CONFLICT'), 409);
  return c.json(ok(await createRole(parsed.data, c.get('userId'))), 201);
});
roleRoutes.put('/roles/:id', requireAuth, requirePermission(PERMISSIONS.roles.update), async (c) => {
  const parsed = await parse(c.req, roleInput.partial());
  if (!parsed.success) return c.json(fail('Invalid role', 'VALIDATION_ERROR'), 400);
  const existing = await db.role.findUnique({ where: { id: c.req.param('id') } });
  if (!existing) return c.json(fail('Role not found', 'NOT_FOUND'), 404);
  if (parsed.data.key && parsed.data.key !== existing.key && (['super_admin', 'admin', 'editor', 'viewer'].includes(existing.key) || ['super_admin', 'admin', 'editor', 'viewer'].includes(parsed.data.key))) return c.json(fail('Reserved role key', 'FORBIDDEN'), 403);
  return c.json(ok(await updateRole(c.req.param('id'), parsed.data, c.get('userId'))));
});
roleRoutes.delete('/roles/:id', requireAuth, requirePermission(PERMISSIONS.roles.delete), async (c) => {
  const id = c.req.param('id');
  const role = await db.role.findUnique({ where: { id } });
  if (!role) return c.json(fail('Role not found', 'NOT_FOUND'), 404);
  if (['super_admin', 'admin', 'editor', 'viewer'].includes(role.key)) return c.json(fail('System role cannot be deleted', 'FORBIDDEN'), 403);
  await deleteRole(id, c.get('userId'));
  return c.json(ok(null));
});
roleRoutes.put('/roles/:id/permissions', requireAuth, requirePermission(PERMISSIONS.roles.update), async (c) => {
  const parsed = await parse(c.req, permissionIdsInput);
  if (!parsed.success) return c.json(fail('Invalid permissions', 'VALIDATION_ERROR'), 400);
  const roleId = c.req.param('id');
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role) return c.json(fail('Role not found', 'NOT_FOUND'), 404);
  if (role.key === 'super_admin') return c.json(fail('Super Admin permissions are implicit', 'FORBIDDEN'), 403);
  const permissions = await db.permission.findMany({ where: { id: { in: parsed.data.permissionIds } } });
  if (permissions.length !== new Set(parsed.data.permissionIds).size) return c.json(fail('Unknown permission', 'VALIDATION_ERROR'), 400);
  const access = c.get('access');
  if (!access.isSuperAdmin && permissions.some((permission) => !access.permissions.includes(permission.key))) return c.json(fail('Cannot grant permissions you do not have', 'FORBIDDEN'), 403);
  await setRolePermissions(roleId, parsed.data.permissionIds, c.get('userId'));
  return c.json(ok(null));
});
