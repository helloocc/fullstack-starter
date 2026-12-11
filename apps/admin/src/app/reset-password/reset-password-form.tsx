'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { authClient } from '@/lib/auth-client';

export function ResetPasswordForm({ token, linkError }: { token?: string; linkError?: string }) {
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(linkError ? '链接无效或已过期，请重新申请。' : '');
  return <main className="flex min-h-screen items-center justify-center p-4"><Card className="w-full max-w-sm">
    <Typography.Title level={3}>设置新密码</Typography.Title>
    {!token || linkError ? <Alert type="error" showIcon message={error || '密码设置链接无效或已过期。'} description={<Link href="/forgot-password">重新申请设置链接</Link>} /> : done ? <Alert type="success" showIcon message="密码已更新，请使用新密码登录。" /> : <>
      <Typography.Paragraph type="secondary">密码至少 6 位。</Typography.Paragraph>
      {error && <Alert role="alert" type="error" message={error} showIcon className="mb-4" />}
      <Form layout="vertical" onFinish={async ({ password }: { password: string }) => {
        setBusy(true); setError('');
        try {
          const result = await authClient.resetPassword({ newPassword: password, token });
          if (result.error) throw new Error(result.error.message || '链接无效或已过期，请重新申请');
          setDone(true);
        } catch (cause) { setError((cause as Error).message); }
        finally { setBusy(false); }
      }}>
        <Form.Item name="password" label="新密码" rules={[{ required: true, message: '请输入新密码' }, { min: 6, message: '密码至少 6 位' }]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Form.Item name="confirmPassword" label="确认新密码" dependencies={['password']} rules={[{ required: true, message: '请确认新密码' }, ({ getFieldValue }) => ({ validator(_, value) { return !value || value === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('两次输入的密码不一致')); } })]}><Input.Password autoComplete="new-password" /></Form.Item>
        <Button type="primary" htmlType="submit" block loading={busy}>更新密码</Button>
      </Form>
    </>}
    <Typography.Paragraph className="mt-4 mb-0"><Link href="/login">返回登录</Link></Typography.Paragraph>
  </Card></main>;
}
