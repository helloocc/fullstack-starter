'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Form, Input, Typography } from 'antd';
import { AppstoreOutlined, AuditOutlined, SafetyCertificateOutlined, UserOutlined } from '@ant-design/icons';
import { authClient } from '@/lib/auth-client';
import Link from 'next/link';

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signIn = async ({ email, password }: { email: string; password: string }) => {
    setBusy(true);
    setError('');
    try {
      const result = await authClient.signIn.email({ email: email.trim(), password });
      if (result.error) {
        setError(result.error.status === 429 ? '尝试次数过多，请稍后再试。' : result.error.message || '账号或密码错误');
        return;
      }
      router.replace('/');
    } catch (cause) { setError((cause as Error).message || '网络连接失败，请稍后重试'); }
    finally { setBusy(false); }
  };

  return <main className="login-page">
    <section className="login-brand-panel" aria-label="Fullstack Starter 管理后台">
      <div className="login-brand-content">
        <div className="login-brand-lockup"><span className="login-brand-mark"><AppstoreOutlined /></span><span>FULLSTACK STARTER</span></div>
        <div className="login-brand-copy">
          <Typography.Text className="login-eyebrow">ADMIN WORKSPACE</Typography.Text>
          <Typography.Title className="login-brand-title">清晰管理，<br />从容协作。</Typography.Title>
          <Typography.Paragraph className="login-brand-description">一个专注于账号、权限与操作追踪的管理工作空间。</Typography.Paragraph>
        </div>
        <div className="login-capabilities">
          <div><UserOutlined /><span>系统用户</span></div>
          <div><SafetyCertificateOutlined /><span>角色与权限</span></div>
          <div><AuditOutlined /><span>操作审计</span></div>
        </div>
        <div className="login-brand-footer"><span className="login-status-dot" /> 安全管理工作空间</div>
      </div>
      <div className="login-orbit login-orbit-one" aria-hidden="true" />
      <div className="login-orbit login-orbit-two" aria-hidden="true" />
      <div className="login-grid" aria-hidden="true" />
    </section>
    <section className="login-form-panel">
      <div className="login-form-wrap">
        <div className="login-mobile-brand"><span className="login-brand-mark"><AppstoreOutlined /></span><span>FULLSTACK STARTER</span></div>
        <Typography.Text className="login-form-kicker">欢迎回来</Typography.Text>
        <Typography.Title level={2} className="login-form-title">登录你的工作空间</Typography.Title>
        <Typography.Paragraph className="login-form-description">使用管理员分配的账号继续。</Typography.Paragraph>
        {error && <Alert role="alert" type="error" message={error} showIcon className="login-error" />}
        <Form layout="vertical" onFinish={signIn} requiredMark={false} className="login-form">
          <Form.Item name="email" label="用户名或邮箱" rules={[{ required: true, message: '请输入用户名或邮箱' }]}><Input size="large" prefix={<UserOutlined />} autoComplete="username" placeholder="输入用户名或邮箱" /></Form.Item>
          <Form.Item name="password" label={<div className="login-password-label"><span>密码</span><Link href="/forgot-password">忘记密码？</Link></div>} rules={[{ required: true, message: '请输入密码' }]}><Input.Password size="large" autoComplete="current-password" placeholder="输入密码" /></Form.Item>
          <Button className="login-submit" type="primary" htmlType="submit" block loading={busy}>登录</Button>
        </Form>
        <div className="login-form-note"><SafetyCertificateOutlined /><span>仅限已获授权的账号访问</span></div>
      </div>
      <div className="login-copyright">Fullstack Starter · Admin Template</div>
    </section>
  </main>;
}
