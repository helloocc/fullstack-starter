import { ADMIN_NAVIGATION } from '@starter/shared';

export const sidebarItems = ADMIN_NAVIGATION.map(({ key, label, group }) => ({ key, label: `${group} · ${label}` }));
export type SidebarItemKey = (typeof ADMIN_NAVIGATION)[number]['key'];
export const defaultSidebarItems = ADMIN_NAVIGATION.map((item) => item.key);
