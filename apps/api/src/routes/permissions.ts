import { Hono } from 'hono';
import { db } from '@starter/db';
import { ok, PERMISSIONS } from '@starter/shared';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth, requirePermission } from '../middleware.ts';

export const permissionRoutes = new Hono<ApiEnv>();
permissionRoutes.get('/permissions', requireAuth, requirePermission(PERMISSIONS.permissions.read), async (c) => c.json(ok(await db.permission.findMany({ orderBy: [{ module: 'asc' }, { key: 'asc' }] }))));
