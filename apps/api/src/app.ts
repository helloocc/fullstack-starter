import { Hono } from 'hono';
import { randomUUID } from 'node:crypto';
import { fail } from '@starter/shared';
import { logger, requestContext } from '@starter/logger';
import type { ApiEnv } from './middleware.ts';
import { authRoutes } from './routes/auth.ts';
import { meRoutes } from './routes/me.ts';
import { systemRoutes } from './routes/system.ts';
import { permissionRoutes } from './routes/permissions.ts';
import { roleRoutes } from './routes/roles.ts';
import { userRoutes } from './routes/users.ts';
import { auditLogRoutes } from './routes/audit-logs.ts';

export { requireAuth, requirePermission, requireRole } from './middleware.ts';

export const app = new Hono<ApiEnv>();
const api = new Hono<ApiEnv>();

app.use('*', async (c, next) => {
  const requestId = randomUUID();
  const start = Date.now();
  c.header('x-request-id', requestId);
  return requestContext.run({ requestId }, async () => {
    try { await next(); }
    finally { logger.info({ method: c.req.method, path: c.req.path, statusCode: c.res.status, duration: Date.now() - start }, 'request completed'); }
  });
});

app.onError((error, c) => {
  logger.error({ err: error }, 'request failed');
  const code = (error as { code?: string }).code;
  if (code === 'P2025') return c.json(fail('Resource not found', 'NOT_FOUND'), 404);
  if (code === 'P2002') return c.json(fail('Value already exists', 'CONFLICT'), 409);
  if (code === 'P2003') return c.json(fail('Related record is invalid', 'VALIDATION_ERROR'), 400);
  return c.json(fail('Internal server error', 'INTERNAL_ERROR'), 500);
});
app.notFound((c) => c.json(fail('Not found', 'NOT_FOUND'), 404));

api.route('/', authRoutes);
api.route('/', meRoutes);
api.route('/', systemRoutes);
api.route('/', permissionRoutes);
api.route('/', roleRoutes);
api.route('/', userRoutes);
api.route('/', auditLogRoutes);
app.route('/api/v1', api);
