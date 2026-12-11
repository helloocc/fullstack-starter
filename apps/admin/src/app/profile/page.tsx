'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, Card, Form, Input, List, Modal, Tag, Typography, message } from 'antd';
import { DesktopOutlined, EditOutlined, LockOutlined, ReloadOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { api } from '@starter/api-client';
import { Shell, useAccess } from '@/components/shell';
import { authClient } from '@/lib/auth-client';

type Session = { id: string; createdAt: Date; expiresAt: Date; ipAddress?: string | null; userAgent?: string | null };

function ProfileContent() {
  const { me } = useAccess();
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string>();
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [saving, setSaving] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [passwordForm] = Form.useForm();
  const [msg, holder] = message.useMessage();

  useEffect(() => { if (me) { setName(me.name); setSavedName(me.name); } }, [me]);
  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const [list, current] = await Promise.all([authClient.listSessions(), authClient.getSession()]);
      if (list.error) throw new Error(list.error.message);
      if (current.error) throw new Error(current.error.message);
      setSessions(Array.isArray(list.data) ? list.data : []);
      setCurrentSessionId(current.data?.session.id);
    } catch (cause) { msg.error((cause as Error).message); }
    finally { setLoadingSessions(false); }
  };
  useEffect(() => { void loadSessions(); }, []);
  useEffect(() => {
    const syncPasswordDialog = () => setPasswordOpen(window.location.hash === '#password');
    syncPasswordDialog();
    window.addEventListener('hashchange', syncPasswordDialog);
    return () => window.removeEventListener('hashchange', syncPasswordDialog);
  }, []);
  const closePasswordDialog = () => {
    setPasswordOpen(false);
    passwordForm.resetFields();
    if (window.location.hash === '#password') window.history.replaceState(null, '', window.location.pathname + window.location.search);
  };

  return <>{holder}<div className="profile-layout">
    <Card bordered={false} className="profile-card" title={<span className="profile-card-title"><UserOutlined />个人资料</span>}>
      <div className="profile-summary profile-identity">
        <span className="profile-user-icon" aria-hidden="true"><UserOutlined /></span>
        <div className="profile-summary-copy">
          {editingName ? <Form className="profile-name-form" layout="vertical" onFinish={async () => {
            const nextName = name.trim();
            if (!nextName || saving) return;
            setSaving(true);
            try {
              await api('/me', { method: 'PUT', body: JSON.stringify({ name: nextName }) });
              setSavedName(nextName); setEditingName(false);
              window.dispatchEvent(new CustomEvent('profile-updated', { detail: { name: nextName } }));
              msg.success('昵称已更新');
            } catch (cause) { msg.error((cause as Error).message); }
            finally { setSaving(false); }
          }}>
            <Form.Item><Input autoFocus aria-label="昵称" value={name} maxLength={100} disabled={saving} onChange={(event) => setName(event.target.value)} /></Form.Item>
            <div className="profile-name-actions"><Button type="primary" size="small" htmlType="submit" loading={saving} disabled={!name.trim() || name.trim() === savedName}>保存</Button><Button size="small" disabled={saving} onClick={() => { setName(savedName); setEditingName(false); }}>取消</Button></div>
          </Form> : <div className="profile-name-display"><Typography.Text strong>{savedName || '—'}</Typography.Text><Button type="text" size="small" icon={<EditOutlined />} aria-label="修改昵称" disabled={!me} onClick={() => { setName(savedName); setEditingName(true); }}>修改</Button></div>}
          <Typography.Text type="secondary" className="profile-email">{me?.email || '—'}</Typography.Text>
        </div>
      </div>
      <dl className="profile-details" aria-label="账号信息">
        <div><dt>用户名</dt><dd>{me?.username || '未设置'}</dd></div>
        <div><dt>角色</dt><dd className="profile-roles">{me?.roles.length ? me.roles.map((role) => <Tag key={role} bordered={false}>{({ super_admin: '超级管理员', admin: '管理员', editor: '编辑者', viewer: '查看者' } as Record<string, string>)[role] || role}</Tag>) : '—'}</dd></div>
      </dl>
      <div className="profile-security-action"><Typography.Text>账号安全</Typography.Text><Button size="small" icon={<LockOutlined />} onClick={() => setPasswordOpen(true)}>修改密码</Button></div>
    </Card>
    <Modal title="修改密码" open={passwordOpen} onCancel={closePasswordDialog} onOk={() => passwordForm.submit()} okText="更新密码" cancelText="取消" confirmLoading={changingPassword} cancelButtonProps={{ disabled: changingPassword }} closable={!changingPassword} maskClosable={!changingPassword} keyboard={!changingPassword}>
      <Typography.Paragraph type="secondary" className="profile-card-description">密码至少 6 位，修改后其他登录会话将自动退出。</Typography.Paragraph>
      <Form form={passwordForm} layout="vertical" onFinish={async (values: { currentPassword: string; newPassword: string }) => {
        setChangingPassword(true);
        try {
          const result = await authClient.changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword, revokeOtherSessions: true });
          if (result.error) throw new Error(result.error.message);
          closePasswordDialog();
          msg.success('密码已修改，其他会话已退出');
          await loadSessions();
        } catch (cause) { msg.error((cause as Error).message); }
        finally { setChangingPassword(false); }
      }}>
        <Form.Item name="currentPassword" label="当前密码" rules={[{ required: true, message: '请输入当前密码' }]}><Input.Password autoComplete="current-password" /></Form.Item>
        <Form.Item name="newPassword" label="新密码" rules={[{ required: true, message: '请输入新密码' }, { min: 6, message: '密码至少 6 位' }]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Form.Item name="confirmPassword" label="确认新密码" dependencies={['newPassword']} rules={[{ required: true, message: '请确认新密码' }, ({ getFieldValue }) => ({ validator(_, value) { return !value || value === getFieldValue('newPassword') ? Promise.resolve() : Promise.reject(new Error('两次输入的密码不一致')); } })]}><Input.Password autoComplete="new-password" /></Form.Item>
      </Form>
    </Modal>
    <Card bordered={false} className="profile-card profile-sessions" title={<span className="profile-card-title"><SafetyCertificateOutlined />登录会话</span>} extra={<Button type="text" icon={<ReloadOutlined />} onClick={() => void loadSessions()} loading={loadingSessions}>刷新</Button>}>
      <Typography.Paragraph type="secondary" className="profile-card-description">查看账号的登录设备，及时退出不再使用的会话。</Typography.Paragraph>
      <List loading={loadingSessions} dataSource={sessions} locale={{ emptyText: '暂无会话' }} renderItem={(session) => <List.Item><List.Item.Meta avatar={<span className="profile-device-icon"><DesktopOutlined /></span>} title={<div className="profile-session-title"><Typography.Text strong>{session.userAgent?.match(/Firefox|Edg|Chrome|Safari/)?.[0]?.replace('Edg', 'Edge') || '未知浏览器'}{session.userAgent ? ` · ${/Android|iPhone|iPad/.test(session.userAgent) ? '移动设备' : '桌面设备'}` : ''}</Typography.Text>{session.id === currentSessionId && <Tag color="success" bordered={false}>当前会话</Tag>}</div>} description={<div className="profile-session-description"><span>{session.ipAddress || '未知 IP'}</span><span>登录于 {new Date(session.createdAt).toLocaleString('zh-CN')}</span></div>} /></List.Item>} />
      {sessions.length > 1 && <div className="profile-card-actions"><Button danger loading={revoking} onClick={async () => { setRevoking(true); try { const result = await authClient.revokeOtherSessions(); if (result.error) throw new Error(result.error.message); msg.success('其他会话已退出'); await loadSessions(); } catch (cause) { msg.error((cause as Error).message); } finally { setRevoking(false); } }}>退出其他会话</Button></div>}
      {!loadingSessions && sessions.length === 0 && <Alert type="info" showIcon message="无法获取会话时，请重新登录后重试。" />}
    </Card>
  </div></>;
}

export default function ProfilePage() { return <Shell><ProfileContent /></Shell>; }
