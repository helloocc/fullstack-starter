export const ok = <T>(data: T, message = 'success') => ({ success: true as const, data, message });
export const fail = (message: string, code: string) => ({ success: false as const, data: null, message, code });
export type ApiResponse<T> = ReturnType<typeof ok<T>> | ReturnType<typeof fail>;

export const PERMISSIONS = {
  dashboard: 'system:read',
  users: { read: 'user:read', create: 'user:create', update: 'user:update', delete: 'user:delete' },
  roles: { read: 'role:read', create: 'role:create', update: 'role:update', delete: 'role:delete' },
  permissions: { read: 'permission:read' },
  auditLogs: { read: 'audit:read' },
  settings: { update: 'system:update' },
} as const;

export const ADMIN_NAVIGATION = [
  { key: 'dashboard', label: '概览', group: '工作台', href: '/', permission: PERMISSIONS.dashboard },
  { key: 'business', label: '业务管理', group: '业务管理', href: '/business' },
  { key: 'roles', label: '角色管理', group: '权限与安全', href: '/roles', permission: PERMISSIONS.roles.read },
  { key: 'permissions', label: '权限管理', group: '权限与安全', href: '/permissions', permission: PERMISSIONS.permissions.read },
  { key: 'audit-logs', label: '操作日志', group: '权限与安全', href: '/audit-logs', permission: PERMISSIONS.auditLogs.read },
  { key: 'users', label: '用户管理', group: '系统管理', href: '/users', permission: PERMISSIONS.users.read },
  { key: 'settings', label: '系统设置', group: '系统管理', href: '/settings', permission: PERMISSIONS.settings.update },
] as const;

export const ADMIN_NAVIGATION_GROUPS = ['工作台', '业务管理', '权限与安全', '系统管理'] as const;

export const ADMIN_ROUTE_POLICIES = [
  { path: '/audit-logs/auth', permission: PERMISSIONS.auditLogs.read },
  { path: '/roles/permissions', permission: PERMISSIONS.roles.read },
  { path: '/users/disabled', permission: PERMISSIONS.users.read },
  { path: '/audit-logs', permission: PERMISSIONS.auditLogs.read },
  { path: '/permissions', permission: PERMISSIONS.permissions.read },
  { path: '/settings', permission: PERMISSIONS.settings.update },
  { path: '/business', permission: null },
  { path: '/profile', permission: null },
  { path: '/users', permission: PERMISSIONS.users.read },
  { path: '/roles', permission: PERMISSIONS.roles.read },
  { path: '/', permission: PERMISSIONS.dashboard },
] as const;

export const ADMIN_MENU_KEYS = ADMIN_NAVIGATION.map(({ key }) => key) as [string, ...string[]];

export function hasPermission(access: { permissions: readonly string[]; isSuperAdmin: boolean }, permission?: string | null) {
  return !permission || access.isSuperAdmin || access.permissions.includes(permission);
}

export function permissionForPath(pathname: string) {
  return ADMIN_ROUTE_POLICIES.find(({ path }) => path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`))?.permission;
}
