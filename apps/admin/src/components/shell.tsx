'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Button, Drawer, Dropdown, Layout, Menu, Result, Tabs, Typography } from 'antd';
import { AppstoreOutlined, DownOutlined, LogoutOutlined, MenuOutlined, PartitionOutlined, SafetyCertificateOutlined, SettingOutlined, UserOutlined } from '@ant-design/icons';
import { api } from '@starter/api-client';
import { ADMIN_NAVIGATION, ADMIN_NAVIGATION_GROUPS, hasPermission, permissionForPath } from '@starter/shared';
import { authClient } from '@/lib/auth-client';
import { defaultSidebarItems, sidebarItems } from '@/lib/sidebar-items';
import type { Me } from '@/lib/types';

const { Header, Sider, Content } = Layout;
type NavItem = { key: string; label: string; href: string; permission?: string };
type NavGroup = { key: string; label: string; icon: React.ReactNode; children: NavItem[] };
const groupIcons: Record<(typeof ADMIN_NAVIGATION_GROUPS)[number], React.ReactNode> = {
  '工作台': <AppstoreOutlined />,
  '业务管理': <PartitionOutlined />,
  '权限与安全': <SafetyCertificateOutlined />,
  '系统管理': <SettingOutlined />,
};
const navGroups: NavGroup[] = ADMIN_NAVIGATION_GROUPS.map((group) => ({
  key: group,
  label: group,
  icon: groupIcons[group],
  children: ADMIN_NAVIGATION.filter((item) => item.group === group).map((item) => ({ ...item })),
}));
const subTabs: Record<string, Array<{ key: string; label: string; href: string }>> = {
  'audit-logs': [{ key: 'all', label: '全部日志', href: '/audit-logs' }, { key: 'auth', label: '登录日志', href: '/audit-logs/auth' }],
  permissions: [{ key: 'list', label: '权限列表', href: '/permissions' }],
};

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(); const router = useRouter();
  const [me, setMe] = useState<Me | null>(null); const [collapsed, setCollapsed] = useState(false); const [mobileNavOpen, setMobileNavOpen] = useState(false); const [ready, setReady] = useState(false);
  useEffect(() => setMobileNavOpen(false), [pathname]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 901px)');
    const closeOnDesktop = () => { if (desktop.matches) setMobileNavOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  useEffect(() => { api<Me>('/me').then(setMe).catch(() => router.replace('/login')).finally(() => setReady(true)); }, [router]);
  useEffect(() => {
    const updateProfile = (event: Event) => {
      const name = (event as CustomEvent<{ name?: string }>).detail?.name;
      if (name) setMe((current) => current ? { ...current, name } : current);
    };
    window.addEventListener('profile-updated', updateProfile);
    return () => window.removeEventListener('profile-updated', updateProfile);
  }, []);
  const [systemName, setSystemName] = useState('Fullstack Starter');
  const [visibleSidebarItems, setVisibleSidebarItems] = useState<string[]>([...defaultSidebarItems]);
  useEffect(() => {
    api<Record<string, string>>('/system/settings').then((settings) => {
      setSystemName(settings.name || 'Fullstack Starter');
      try {
        const configuredItems: unknown = JSON.parse(settings.sidebarItems || 'null');
        if (Array.isArray(configuredItems) && configuredItems.every((key) => sidebarItems.some((item) => item.key === key))) setVisibleSidebarItems(configuredItems);
      } catch { /* Use all sidebar items when no valid configuration has been saved. */ }
    }).catch(() => {});
    const updateSettings = (event: Event) => {
      const detail = (event as CustomEvent<{ name?: string; sidebarItems?: string[] }>).detail;
      if (detail.name) setSystemName(detail.name);
      if (detail.sidebarItems) setVisibleSidebarItems(detail.sidebarItems);
    };
    window.addEventListener('system-settings-updated', updateSettings);
    return () => window.removeEventListener('system-settings-updated', updateSettings);
  }, []);
  const current = pathname.split('/')[1] || 'dashboard';
  const currentLabel = current === 'profile' ? '个人中心' : ADMIN_NAVIGATION.find((item) => item.key === current)?.label ?? '工作台';
  const currentDescription: Record<string, string> = {
    dashboard: '欢迎回来，查看系统运行概况。',
    business: '业务模块将在这里展示。',
    users: '管理系统用户账号、状态与角色分配。',
    roles: '配置角色并管理其访问权限。',
    permissions: '查看系统模块与权限定义。',
    'audit-logs': '查看并追踪系统中的关键操作记录。',
    settings: '配置系统基础信息。',
    profile: '管理个人资料与账号安全。',
  };
  const access = me ?? { permissions: [], isSuperAdmin: false };
  const visibleNav = useMemo(() => navGroups.map((group) => ({ ...group, children: group.children.filter((item) => visibleSidebarItems.includes(item.key) && hasPermission(access, item.permission)) })).filter((group) => group.children.length > 0), [access, visibleSidebarItems]);
  const currentGroup = visibleNav.find((group) => group.children.some((item) => item.key === current))?.key;
  const openGroups = currentGroup ? [currentGroup] : [];
  const navigationItems = visibleNav.map((group) => ({ key: group.key, icon: group.icon, label: group.label, title: group.label, type: 'submenu' as const, children: group.children.map((item) => ({ key: item.key, label: <Link href={item.href}>{item.label}</Link> })) }));
  const signOut = async () => { await authClient.signOut(); router.replace('/login'); };
  if (!ready) return <div className="app-loading">加载中…</div>;
  if (!me) return null;
  const requiredPermission = permissionForPath(pathname);
  const denied = !hasPermission(access, requiredPermission);
  return <Layout className="admin-layout">
    <Sider collapsible collapsed={collapsed} onCollapse={setCollapsed} breakpoint="lg" theme="light" width={240} className="admin-sider"><div className="brand"><span className="brand-mark">FS</span>{!collapsed && <span>{systemName}</span>}</div><Menu mode="inline" theme="light" selectedKeys={[current]} defaultOpenKeys={openGroups} items={navigationItems} /></Sider>
    <Drawer className="mobile-nav-drawer" title={<div className="brand"><span className="brand-mark">FS</span><span>{systemName}</span></div>} placement="left" width="min(320px, calc(100vw - 24px))" open={mobileNavOpen} onClose={() => setMobileNavOpen(false)}><Menu key={currentGroup ?? 'none'} mode="inline" theme="light" selectedKeys={[current]} defaultOpenKeys={openGroups} items={navigationItems} onClick={() => setMobileNavOpen(false)} /></Drawer>
    <Layout className="admin-main"><Header className="admin-header"><Button type="text" className="mobile-menu-button" aria-label="打开导航菜单" aria-expanded={mobileNavOpen} icon={<MenuOutlined />} onClick={() => setMobileNavOpen(true)} /><div className="header-page-info"><Typography.Text strong className="header-page-title">{currentLabel}</Typography.Text><Typography.Text type="secondary" className="header-page-description">{currentDescription[current]}</Typography.Text></div><Dropdown trigger={['click']} placement="bottomRight" menu={{ items: [{ key: 'profile', icon: <UserOutlined />, label: <Link href="/profile">个人中心</Link> }, { type: 'divider' }, { key: 'sign-out', icon: <LogoutOutlined />, label: '退出登录', danger: true, onClick: signOut }] }}><Button type="text" className="header-account" aria-label="账号菜单" icon={<UserOutlined className="user-icon" />}><span className="header-user-name">{me.name}</span><DownOutlined className="header-dropdown-chevron" /></Button></Dropdown></Header><Content className="admin-content">{denied ? <Result status="403" title="无权访问" subTitle="当前账号没有访问此页面的权限。" extra={<Button type="primary" href="/">返回工作台</Button>} /> : children}</Content></Layout>
  </Layout>;
}
export function PageTabs() { const pathname = usePathname(); const current = pathname.split('/')[1] || 'dashboard'; const tabs = subTabs[current] ?? []; if (!tabs.length) return null; return <Tabs className="page-tabs" activeKey={tabs.find((tab) => tab.href === pathname)?.key ?? tabs[0].key} items={tabs.map((tab) => ({ key: tab.key, label: <Link href={tab.href}>{tab.label}</Link> }))} />; }
export function useAccess() { const [me, setMe] = useState<Me | null>(null); useEffect(() => { api<Me>('/me').then(setMe).catch(() => {}); }, []); return { me, can: (key: string) => !!me && hasPermission(me, key) }; }
