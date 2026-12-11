import type { MiddlewareHandler } from 'hono';
import { auth } from '@starter/auth';
import { db } from '@starter/db';
import { accessFor } from '@starter/rbac';
import { hasPermission } from '@starter/shared';
import { requestContext } from '@starter/logger';
import { fail } from '@starter/shared';

export type Variables = { userId: string; access: Awaited<ReturnType<typeof accessFor>> };
export type ApiEnv = { Variables: Variables };

export const requireAuth: MiddlewareHandler<ApiEnv> = async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json(fail('Authentication required', 'UNAUTHENTICATED'), 401);
  const user = await db.user.findUnique({ where: { id: session.user.id }, select: { disabled: true } });
  if (!user || user.disabled) return c.json(fail('Account disabled', 'ACCOUNT_DISABLED'), 403);
  c.set('userId', session.user.id);
  const context = requestContext.getStore();
  if (context) context.userId = session.user.id;
  await next();
};

export const requirePermission = (key: string): MiddlewareHandler<ApiEnv> => async (c, next) => {
  const access = await accessFor(c.get('userId'));
  c.set('access', access);
  if (!hasPermission(access, key)) return c.json(fail('Permission denied', 'FORBIDDEN'), 403);
  await next();
};

export const requireRole = (key: string): MiddlewareHandler<ApiEnv> => async (c, next) => {
  const access = await accessFor(c.get('userId'));
  if (!access.roles.includes(key) && !access.isSuperAdmin) return c.json(fail('Role required', 'FORBIDDEN'), 403);
  await next();
};
