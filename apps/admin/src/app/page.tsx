'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Alert, Button, Card, Col, List, Row, Statistic, Tag, Typography } from 'antd';
import { AppstoreOutlined, LockOutlined, SafetyCertificateOutlined, TeamOutlined } from '@ant-design/icons';
import { Shell, useAccess } from '@/components/shell';
import { api } from '@starter/api-client';
import { PERMISSIONS } from '@starter/shared';

type Dashboard = {
  users: number;
  roles: number;
  permissions: number;
  recent: Array<{ id: string; module: string; action: string; createdAt: string }>;
};
const actionLabel: Record<string, string> = { login: '登录', logout: '退出', create: '创建', update: '更新', delete: '删除' };
const moduleLabel: Record<string, string> = { auth: '账号认证', user: '用户', role: '角色', system: '系统' };
export default function Home() {
  const [data, setData] = useState<Dashboard | null>(null);
  const { can } = useAccess();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => { setLoading(true); setError(''); api<Dashboard>('/system/dashboard').then(setData).catch((cause) => setError((cause as Error).message)).finally(() => setLoading(false)); }, [attempt]);
  return <Shell>
    <section className="dashboard-welcome">
      <div className="dashboard-welcome-copy">
        <Typography.Text className="dashboard-kicker">WORKSPACE OVERVIEW</Typography.Text>
        <Typography.Title level={3} className="dashboard-welcome-title">系统运行概况</Typography.Title>
        <Typography.Text className="dashboard-welcome-description">查看账号、权限与最近的管理动态。</Typography.Text>
      </div>
      <div className="dashboard-welcome-mark" aria-hidden="true"><AppstoreOutlined /></div>
    </section>
    {error ? <Alert type="error" showIcon message="工作台数据加载失败" description={error} action={<Button size="small" onClick={() => setAttempt((value) => value + 1)}>重试</Button>} /> : <Row gutter={[16, 16]}>
      <Col xs={24} sm={8}><Card bordered={false} className="stat-card"><Statistic loading={loading} title="用户总数" value={data?.users ?? 0} prefix={<TeamOutlined />} /></Card></Col>
      <Col xs={24} sm={8}><Card bordered={false} className="stat-card"><Statistic loading={loading} title="角色总数" value={data?.roles ?? 0} prefix={<LockOutlined />} /></Card></Col>
      <Col xs={24} sm={8}><Card bordered={false} className="stat-card"><Statistic loading={loading} title="权限总数" value={data?.permissions ?? 0} prefix={<SafetyCertificateOutlined />} /></Card></Col>
    </Row>}
    <Row gutter={[16, 16]} className="dashboard-row">
      <Col xs={24}><Card bordered={false} title="最近操作" extra={can(PERMISSIONS.auditLogs.read) ? <Link href="/audit-logs">查看全部</Link> : null}>
        {error ? <Typography.Text type="danger">操作记录暂时无法加载。</Typography.Text> : <List loading={loading} dataSource={data?.recent ?? []} locale={{ emptyText: '暂无操作记录' }} renderItem={(item) => <List.Item><List.Item.Meta title={`${moduleLabel[item.module] ?? item.module} · ${actionLabel[item.action] ?? item.action}`} description={new Date(item.createdAt).toLocaleString('zh-CN')} /><Tag bordered={false} color={item.action === 'delete' ? 'error' : item.action === 'create' ? 'success' : 'default'}>{actionLabel[item.action] ?? item.action}</Tag></List.Item>} />}
      </Card></Col>
    </Row>
  </Shell>;
}
