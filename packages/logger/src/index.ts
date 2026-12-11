import { AsyncLocalStorage } from 'node:async_hooks';
import pino from 'pino';
export type RequestContext = { requestId: string; userId?: string };
export const requestContext = new AsyncLocalStorage<RequestContext>();
export function createLogger(service: string) {
  // Next.js route workers must not spawn a pino-pretty transport. Opt in only
  // for the standalone API process with LOG_PRETTY=true.
  const transport = process.env.LOG_PRETTY === 'true' && service !== 'admin'
    ? { target: 'pino-pretty', options: { colorize: true } }
    : undefined;
  const base = pino({ level: process.env.LOG_LEVEL ?? 'info', base: { service }, redact: { paths: ['password','*.password','token','*.token','cookie','*.cookie','authorization','*.authorization'], censor: '[REDACTED]' }, timestamp: pino.stdTimeFunctions.isoTime, transport });
  return {
    info: (obj: object, message: string) => base.info({ ...requestContext.getStore(), ...obj }, message),
    warn: (obj: object, message: string) => base.warn({ ...requestContext.getStore(), ...obj }, message),
    error: (obj: object, message: string) => base.error({ ...requestContext.getStore(), ...obj }, message),
    debug: (obj: object, message: string) => base.debug({ ...requestContext.getStore(), ...obj }, message),
  };
}
export const logger = createLogger(process.env.SERVICE_NAME ?? 'api');
