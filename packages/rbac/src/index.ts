import { db } from '@starter/db';
export async function accessFor(userId: string) {
  const memberships = await db.userRole.findMany({ where: { userId }, include: { role: { include: { permissions: { include: { permission: true } } } } } });
  const roles = memberships.map((m) => m.role.key);
  const permissions = [...new Set(memberships.flatMap((m) => m.role.permissions.map((p) => p.permission.key)))];
  return { roles, permissions, isSuperAdmin: roles.includes('super_admin') };
}
