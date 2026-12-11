import { serve } from '@hono/node-server';
import { logger } from '@starter/logger';
import { app } from './app.ts';

const port = Number(process.env.API_PORT ?? 3001);
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' });
logger.info({ port }, 'API started');
