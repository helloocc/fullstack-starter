import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { validateApiEnvironment } from '@starter/config';

const envFile = fileURLToPath(new URL('../../../.env', import.meta.url));
if (existsSync(envFile)) loadEnvFile(envFile);
const { warnings } = validateApiEnvironment(process.env);

const { logger } = await import('@starter/logger');
for (const warning of warnings) logger.warn({}, warning);
const { app } = await import('./app.ts');
const port = Number(process.env.API_PORT ?? 3001);
serve({ fetch: app.fetch, port, hostname: '0.0.0.0' });
logger.info({ port }, 'API started');
