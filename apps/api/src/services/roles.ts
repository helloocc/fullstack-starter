import { db } from '@starter/db';
import { audit } from '@starter/audit';
import type { z } from 'zod';
import { roleInput } from '@starter/validators';

export function listRoles() { return db.role.findMany({ include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } }, orderBy: { name: 'asc' } }); }
export function createRole(input: z.infer<typeof roleInput>, actorId: string) {
  return db.$transaction(async (tx) => {
    const role = await tx.role.create({ data: input });
    await audit({ userId: actorId, action: 'create', module: 'role', resourceId: role.id }, tx);
    return role;
  });
}
export function updateRole(id: string, input: Partial<z.infer<typeof roleInput>>, actorId: string) {
  return db.$transaction(async (tx) => {
    const role = await tx.role.update({ where: { id }, data: input });
    await audit({ userId: actorId, action: 'update', module: 'role', resourceId: role.id }, tx);
    return role;
  });
}
export async function deleteRole(id: string, actorId: string) {
  await db.$transaction(async (tx) => {
    await tx.role.delete({ where: { id } });
    await audit({ userId: actorId, action: 'delete', module: 'role', resourceId: id }, tx);
  });
}
export async function setRolePermissions(roleId: string, permissionIds: string[], actorId: string) {
  await db.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({ data: permissionIds.map((permissionId) => ({ roleId, permissionId })) });
    await audit({ userId: actorId, action: 'permissions_update', module: 'role', resourceId: roleId }, tx);
  });
}
