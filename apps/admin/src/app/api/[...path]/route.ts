import type { NextRequest } from 'next/server';
import { createLogger } from '@starter/logger';
export const runtime = 'nodejs';
const logger = createLogger('admin');
async function forward(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const start = Date.now();
  const { path } = await context.params;
  const target = new URL(`/api/${path.join('/')}${request.nextUrl.search}`, process.env.API_INTERNAL_URL ?? 'http://localhost:3001');
  const headers = new Headers(request.headers);
  headers.delete('host'); headers.delete('content-length');
  headers.set('x-forwarded-host', request.nextUrl.host);
  headers.set('x-forwarded-proto', request.nextUrl.protocol.replace(':', ''));
  try {
    const response = await fetch(target, { method: request.method, headers, body: ['GET','HEAD'].includes(request.method) ? undefined : await request.arrayBuffer(), redirect: 'manual', cache: 'no-store' });
    logger.info({ method: request.method, path: request.nextUrl.pathname, statusCode: response.status, duration: Date.now() - start }, 'request proxied');
    return response;
  } catch (err) {
    logger.error({ err }, 'API proxy failed');
    return Response.json({ success: false, data: null, message: 'API unavailable', code: 'API_UNAVAILABLE' }, { status: 502 });
  }
}
export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
