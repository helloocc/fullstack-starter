import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { db } from '@starter/db';
import { audit } from '@starter/audit';
import type { z } from 'zod';
import { userInput } from '@starter/validators';

export async function listUsers(page: number, size: number, search: string, status: string | null) {
  const where = { OR: [{ name: { contains: search, mode: 'insensitive' as const } }, { email: { contains: search, mode: 'insensitive' as const } }, { username: { contains: search, mode: 'insensitive' as const } }], ...(status ? { disabled: status === 'disabled' } : {}) };
  const [items, total] = await db.$transaction([db.user.findMany({ where, skip: (page - 1) * size, take: size, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, username: true, email: true, disabled: true, createdAt: true, roles: { include: { role: true } } } }), db.user.count({ where })]);
  return { items, total, page, size };
}
export async function createUser(input: z.infer<typeof userInput>, actorId: string) {
  const id = randomUUID();
  const password = await hashPassword(input.password);
  await db.$transaction(async (tx) => {
    await tx.user.create({ data: { id, name: input.name, username: input.username, email: input.email } });
    await tx.account.create({ data: { id: randomUUID(), accountId: id, providerId: 'credential', userId: id, password } });
    await audit({ userId: actorId, action: 'create', module: 'user', resourceId: id }, tx);
  });
  return { id };
}
export async function updateUser(id: string, input: { name?: string; username?: string; disabled?: boolean }, actorId: string) {
  return db.$transaction(async (tx) => {
    const user = await tx.user.update({ where: { id }, data: input, select: { id: true, name: true, disabled: true } });
    await audit({ userId: actorId, action: 'update', module: 'user', resourceId: id }, tx);
    return user;
  });
}
export async function setUserRoles(userId: string, roleIds: string[], actorId: string) {
  await db.$transaction(async (tx) => {
    await tx.userRole.deleteMany({ where: { userId } });
    await tx.userRole.createMany({ data: roleIds.map((roleId) => ({ userId, roleId })) });
    await audit({ userId: actorId, action: 'roles_update', module: 'user', resourceId: userId }, tx);
  });
}
export async function deleteUser(id: string, actorId: string) {
  await db.$transaction(async (tx) => {
    await tx.user.delete({ where: { id } });
    await audit({ userId: actorId, action: 'delete', module: 'user', resourceId: id }, tx);
  });
}
