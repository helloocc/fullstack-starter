import { Hono } from 'hono';
import { auth } from '@starter/auth';
import { db } from '@starter/db';
import { logger } from '@starter/logger';
import { audit } from '@starter/audit';
import { fail, ok } from '@starter/shared';
import type { ApiEnv } from '../middleware.ts';
import { openapi } from '../openapi.ts';

export const authRoutes = new Hono<ApiEnv>();

authRoutes.get('/health', (c) => c.json(ok({ status: 'ok' })));
authRoutes.get('/openapi.json', (c) => c.json(openapi));
authRoutes.on(['GET', 'POST'], '/auth/*', async (c) => {
  let request = c.req.raw;
  if (!c.req.path.endsWith('/sign-in/email') && !c.req.path.endsWith('/sign-out')) {
    const session = await auth.api.getSession({ headers: request.headers });
    if (session && (await db.user.findUnique({ where: { id: session.user.id }, select: { disabled: true } }))?.disabled) return c.json(fail('Account disabled', 'ACCOUNT_DISABLED'), 403);
  }
  if (c.req.method === 'POST' && c.req.path.endsWith('/sign-in/email')) {
    const payload = await request.clone().json().catch(() => null) as { email?: string; password?: string } | null;
    if (payload?.email) {
      const user = payload.email.includes('@') ? await db.user.findUnique({ where: { email: payload.email }, select: { disabled: true, email: true } }) : await db.user.findUnique({ where: { username: payload.email.toLowerCase() }, select: { disabled: true, email: true } });
      if (user?.disabled) return c.json(fail('Account disabled', 'ACCOUNT_DISABLED'), 403);
      if (user && !payload.email.includes('@')) {
        const headers = new Headers(request.headers);
        headers.delete('content-length');
        request = new Request(request.url, { method: 'POST', headers, body: JSON.stringify({ ...payload, email: user.email }) });
      }
    }
  }
  const before = c.req.path.endsWith('/sign-out') ? await auth.api.getSession({ headers: c.req.raw.headers }) : null;
  const response = await auth.handler(request);
  if (response.ok && c.req.method === 'POST') {
    const isLogin = c.req.path.endsWith('/sign-in/email');
    const isLogout = c.req.path.endsWith('/sign-out');
    if (isLogin || isLogout) {
      const userId = isLogout ? before?.user.id : (await response.clone().json().catch(() => null))?.user?.id;
      await audit({ userId, action: isLogin ? 'login' : 'logout', module: 'auth', ip: c.req.header('x-forwarded-for'), userAgent: c.req.header('user-agent') }).catch((err) => logger.error({ err }, 'auth audit failed'));
    }
  }
  return response;
});
