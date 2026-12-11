import { Hono } from 'hono';
import { db } from '@starter/db';
import { accessFor } from '@starter/rbac';
import { audit } from '@starter/audit';
import { fail, ok } from '@starter/shared';
import { profileInput } from '@starter/validators';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth } from '../middleware.ts';
import { parse } from '../http.ts';

export const meRoutes = new Hono<ApiEnv>();
meRoutes.use('/me', requireAuth);
meRoutes.get('/me', async (c) => {
  const user = await db.user.findUniqueOrThrow({ where: { id: c.get('userId') }, select: { id: true, name: true, username: true, email: true, image: true } });
  return c.json(ok({ ...user, ...await accessFor(user.id) }));
});
meRoutes.put('/me', async (c) => {
  const parsed = await parse(c.req, profileInput);
  if (!parsed.success) return c.json(fail('Invalid profile', 'VALIDATION_ERROR'), 400);
  const id = c.get('userId');
  const user = await db.$transaction(async (tx) => { const user = await tx.user.update({ where: { id }, data: parsed.data, select: { id: true, name: true } }); await audit({ userId: id, action: 'update', module: 'user', resourceId: id }, tx); return user; });
  return c.json(ok(user));
});
