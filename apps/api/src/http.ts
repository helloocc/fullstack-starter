import { db } from '@starter/db';
import { pageQuery } from '@starter/validators';
import { z } from 'zod';

export const parse = async <T extends z.ZodType>(request: { json: () => Promise<unknown> }, schema: T) => schema.safeParse(await request.json().catch(() => null));
export const pagination = (url: string) => pageQuery.safeParse(Object.fromEntries(new URL(url).searchParams));
export const pageResult = <T>(items: T[], total: number, page: number, size: number) => ({ items, total, page, size });

export async function isLastActiveSuperAdmin(userId: string) {
  const membership = await db.userRole.findFirst({ where: { userId, role: { key: 'super_admin' }, user: { disabled: false } } });
  return !!membership && await db.userRole.count({ where: { role: { key: 'super_admin' }, user: { disabled: false } } }) === 1;
}
