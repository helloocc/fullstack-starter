import { Hono } from 'hono';
import { db } from '@starter/db';
import { accessFor } from '@starter/rbac';
import { audit } from '@starter/audit';
import { fail, ok } from '@starter/shared';
import { settingsInput } from '@starter/validators';
import { PERMISSIONS } from '@starter/shared';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth, requirePermission } from '../middleware.ts';
import { parse } from '../http.ts';

export const systemRoutes = new Hono<ApiEnv>();
systemRoutes.get('/system/dashboard', requireAuth, requirePermission(PERMISSIONS.dashboard), async (c) => {
  const access = await accessFor(c.get('userId'));
  return c.json(ok({ users: await db.user.count(), roles: await db.role.count(), permissions: await db.permission.count(), recent: access.isSuperAdmin || access.permissions.includes('audit:read') ? await db.auditLog.findMany({ take: 5, orderBy: { createdAt: 'desc' }, select: { id: true, action: true, module: true, createdAt: true } }) : [] }));
});
systemRoutes.get('/system/settings', requireAuth, async (c) => c.json(ok(Object.fromEntries((await db.systemSetting.findMany()).map((x) => [x.key, x.value])))));
systemRoutes.put('/system/settings', requireAuth, requirePermission(PERMISSIONS.settings.update), async (c) => {
  const parsed = await parse(c.req, settingsInput);
  if (!parsed.success) return c.json(fail('Invalid settings', 'VALIDATION_ERROR'), 400);
  await db.$transaction(async (tx) => {
    for (const [key, value] of Object.entries(parsed.data)) {
      const storedValue = key === 'sidebarItems' ? JSON.stringify(value) : value as string;
      await tx.systemSetting.upsert({ where: { key }, create: { key, value: storedValue }, update: { value: storedValue } });
    }
    await audit({ userId: c.get('userId'), action: 'update', module: 'system' }, tx);
  });
  return c.json(ok(parsed.data));
});
