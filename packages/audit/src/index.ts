import { db } from '@starter/db';
import { requestContext } from '@starter/logger';
export type AuditInput = { userId?: string; action: string; module: string; resource?: string; resourceId?: string; description?: string; ip?: string; userAgent?: string };
export function audit(input: AuditInput, client: Pick<typeof db, 'auditLog'> = db) {
  return client.auditLog.create({ data: { ...input, requestId: requestContext.getStore()?.requestId } });
}
