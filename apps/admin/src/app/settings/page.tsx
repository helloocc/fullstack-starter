'use client';

import { useEffect, useState } from 'react';
import { Button, Card, Checkbox, Form, Input, message, Space, Typography } from 'antd';
import { api } from '@starter/api-client';
import { Shell } from '@/components/shell';
import { defaultSidebarItems, sidebarItems } from '@/lib/sidebar-items';

function SettingsContent() {
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('');
  const [visibleSidebarItems, setVisibleSidebarItems] = useState<string[]>([...defaultSidebarItems]);
  const [saving, setSaving] = useState(false);
  const [msg, holder] = message.useMessage();
  useEffect(() => { api<Record<string, string>>('/system/settings').then((settings) => {
    setName(settings.name || 'Fullstack Starter');
    setLogo(settings.logo || '');
    try {
      const configuredItems: unknown = JSON.parse(settings.sidebarItems || 'null');
      if (Array.isArray(configuredItems) && configuredItems.every((key) => sidebarItems.some((item) => item.key === key))) setVisibleSidebarItems(configuredItems);
    } catch { /* Use all sidebar items when no valid configuration has been saved. */ }
  }).catch((cause) => msg.error((cause as Error).message)); }, [msg]);
  return <>{holder}<Card bordered={false} className="form-card"><Form layout="vertical" onFinish={async () => { setSaving(true); try { await api('/system/settings', { method: 'PUT', body: JSON.stringify({ name, logo, sidebarItems: visibleSidebarItems }) }); window.dispatchEvent(new CustomEvent('system-settings-updated', { detail: { name: name.trim(), sidebarItems: visibleSidebarItems } })); msg.success('已保存'); } catch (cause) { msg.error((cause as Error).message); } finally { setSaving(false); } }}><Form.Item label="系统名称" required><Input value={name} onChange={(event) => setName(event.target.value)} /></Form.Item><Form.Item label="Logo URL"><Input value={logo} onChange={(event) => setLogo(event.target.value)} /></Form.Item><Form.Item label="侧边栏菜单"><Checkbox.Group value={visibleSidebarItems} onChange={(values) => setVisibleSidebarItems(values as string[])}><Space direction="vertical">{sidebarItems.map((item) => <Checkbox key={item.key} value={item.key}>{item.label}</Checkbox>)}</Space></Checkbox.Group><Typography.Text type="secondary">隐藏菜单只影响侧边栏显示，不会改变账号已有的访问权限。</Typography.Text></Form.Item><Button type="primary" htmlType="submit" loading={saving} disabled={!name.trim()}>保存</Button></Form></Card></>;
}

export default function SettingsPage() { return <Shell><SettingsContent /></Shell>; }
