import { z } from 'zod';
import { ADMIN_MENU_KEYS } from '@starter/shared';
export const pageQuery = z.object({ page: z.coerce.number().int().min(1).default(1), size: z.coerce.number().int().min(1).max(100).default(20), search: z.string().trim().default('') });
export const roleInput = z.object({ name: z.string().trim().min(1).max(80), key: z.string().regex(/^[a-z][a-z0-9_]*$/), description: z.string().max(500).optional() });
export const userInput = z.object({ name: z.string().trim().min(1), username: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{2,31}$/).optional(), email: z.email(), password: z.string().min(6) });
export const userUpdateInput = z.object({ name: z.string().trim().min(1).optional(), username: z.string().regex(/^[a-z][a-z0-9_]{2,31}$/).optional(), disabled: z.boolean().optional() });
export const profileInput = z.object({ name: z.string().trim().min(1).max(100) });
export const sidebarItemKey = z.enum(ADMIN_MENU_KEYS);
export const settingsInput = z.object({ name: z.string().min(1).max(100), logo: z.url().or(z.literal('')), sidebarItems: z.array(sidebarItemKey).optional() });
export const roleIdsInput = z.object({ roleIds: z.array(z.string()) });
export const permissionIdsInput = z.object({ permissionIds: z.array(z.string()) });

const dateTime = z.iso.datetime();
export const permissionRecord = z.object({ id: z.string(), key: z.string(), name: z.string(), description: z.string().nullable(), module: z.string() });
export const roleRecord = z.object({ id: z.string(), key: z.string(), name: z.string(), description: z.string().nullable(), createdAt: dateTime, updatedAt: dateTime, permissions: z.array(z.object({ permission: permissionRecord })), _count: z.object({ users: z.number() }).optional() });
export const userRecord = z.object({ id: z.string(), name: z.string(), username: z.string().nullable(), email: z.email(), disabled: z.boolean(), createdAt: dateTime, roles: z.array(z.object({ role: z.object({ id: z.string(), name: z.string() }) })) });
export const auditRecord = z.object({ id: z.string(), userId: z.string().nullable(), module: z.string(), action: z.string(), resourceId: z.string().nullable(), createdAt: dateTime });
export const meRecord = z.object({ id: z.string(), name: z.string(), username: z.string().nullable(), email: z.email(), image: z.string().nullable(), roles: z.array(z.string()), permissions: z.array(z.string()), isSuperAdmin: z.boolean() });
export const pageOf = <T extends z.ZodType>(item: T) => z.object({ items: z.array(item), total: z.number().int(), page: z.number().int(), size: z.number().int() });

export type ApiRoutes = {
  '/health': { status: string };
  '/me': z.infer<typeof meRecord>;
  '/roles': z.infer<typeof roleRecord>[];
  '/permissions': z.infer<typeof permissionRecord>[];
  '/users': z.infer<ReturnType<typeof pageOf<typeof userRecord>>>;
  '/audit-logs': z.infer<ReturnType<typeof pageOf<typeof auditRecord>>>;
  '/system/settings': Record<string, string>;
  '/system/dashboard': { users: number; roles: number; permissions: number; recent: Array<{ id: string; module: string; action: string; createdAt: string }> };
};
