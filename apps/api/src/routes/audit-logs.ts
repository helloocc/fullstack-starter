import { Hono } from 'hono';
import { db } from '@starter/db';
import { fail, ok, PERMISSIONS } from '@starter/shared';
import type { ApiEnv } from '../middleware.ts';
import { requireAuth, requirePermission } from '../middleware.ts';
import { pageResult, pagination } from '../http.ts';

export const auditLogRoutes = new Hono<ApiEnv>();
auditLogRoutes.get('/audit-logs', requireAuth, requirePermission(PERMISSIONS.auditLogs.read), async (c) => {
  const parsed = pagination(c.req.url);
  if (!parsed.success) return c.json(fail('Invalid pagination', 'VALIDATION_ERROR'), 400);
  const { page, size } = parsed.data;
  const query = new URL(c.req.url).searchParams;
  const from = query.get('from');
  const to = query.get('to');
  if ((from && Number.isNaN(Date.parse(from))) || (to && Number.isNaN(Date.parse(to)))) return c.json(fail('Invalid date', 'VALIDATION_ERROR'), 400);
  const where = { ...(query.get('userId') ? { userId: query.get('userId')! } : {}), ...(query.get('module') ? { module: query.get('module')! } : {}), ...(query.get('action') ? { action: query.get('action')! } : {}), ...((from || to) ? { createdAt: { ...(from ? { gte: new Date(from) } : {}), ...(to ? { lte: new Date(to) } : {}) } } : {}) };
  const [items, total] = await db.$transaction([db.auditLog.findMany({ where, skip: (page - 1) * size, take: size, orderBy: { createdAt: 'desc' } }), db.auditLog.count({ where })]);
  return c.json(ok(pageResult(items, total, page, size)));
});
