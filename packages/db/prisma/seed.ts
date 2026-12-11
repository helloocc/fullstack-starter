import { randomUUID } from 'node:crypto';
import { hashPassword } from 'better-auth/crypto';
import { db } from '../src/index.ts';

const modules = ['user', 'role', 'permission', 'audit', 'system'];
const permissions = modules.flatMap((module) => (module === 'audit' || module === 'permission' ? ['read'] : ['read', 'create', 'update', 'delete']).map((action) => `${module}:${action}`));
const rolePermissions: Record<string, string[]> = {
  admin: permissions.filter((key) => !key.endsWith(':delete')),
  editor: [],
  viewer: [],
};

for (const key of permissions) await db.permission.upsert({ where: { key }, create: { key, name: key, module: key.split(':')[0] }, update: {} });
for (const [key, name] of Object.entries({ super_admin: 'Super Admin', admin: 'Admin', editor: 'Editor', viewer: 'Viewer' })) {
  const role = await db.role.upsert({ where: { key }, create: { key, name }, update: { name } });
  if (key !== 'super_admin') {
    for (const permissionKey of rolePermissions[key]) {
      const permission = await db.permission.findUniqueOrThrow({ where: { key: permissionKey } });
      await db.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } }, create: { roleId: role.id, permissionId: permission.id }, update: {} });
    }
  }
}
const email = process.env.ADMIN_EMAIL;
const password = process.env.ADMIN_PASSWORD;
if (email && password) {
  if (password.length < 6) throw new Error('ADMIN_PASSWORD must have at least 6 characters');
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) throw new Error('Admin email already exists; seed will not change an existing account');
  const role = await db.role.findUniqueOrThrow({ where: { key: 'super_admin' } });
  const userId = randomUUID();
  const username = process.env.ADMIN_USERNAME?.toLowerCase();
  await db.$transaction(async (tx) => {
    await tx.user.create({ data: { id: userId, name: process.env.ADMIN_NAME ?? 'Administrator', username, email, emailVerified: true } });
    await tx.account.create({ data: { id: randomUUID(), accountId: userId, providerId: 'credential', userId, password: await hashPassword(password) } });
    await tx.userRole.create({ data: { userId, roleId: role.id } });
  });
  console.log(`Created administrator ${email}`);
} else {
  console.log('Roles and permissions initialized. Set ADMIN_EMAIL and ADMIN_PASSWORD to create an administrator.');
}
await db.$disconnect();
