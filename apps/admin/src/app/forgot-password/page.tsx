'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Alert, Button, Card, Form, Input, Typography } from 'antd';
import { authClient } from '@/lib/auth-client';

export default function ForgotPasswordPage() {
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <main className="flex min-h-screen items-center justify-center p-4"><Card className="w-full max-w-sm">
    <Typography.Title level={3}>找回密码</Typography.Title>
    <Typography.Paragraph type="secondary">输入账号邮箱。如果邮箱对应一个账号，我们会发送密码设置链接。</Typography.Paragraph>
    {error && <Alert role="alert" type="error" message={error} showIcon className="mb-4" />}
    {submitted ? <Alert type="success" showIcon message="如果邮箱对应一个账号，请查收密码设置邮件。" /> : <Form layout="vertical" onFinish={async ({ email }: { email: string }) => {
      setBusy(true); setError('');
      try {
        const result = await authClient.requestPasswordReset({ email: email.trim(), redirectTo: `${window.location.origin}/reset-password` });
        if (result.error) throw new Error(result.error.message || '暂时无法处理请求，请稍后重试');
        setSubmitted(true);
      } catch (cause) { setError((cause as Error).message); }
      finally { setBusy(false); }
    }}>
      <Form.Item name="email" label="邮箱" rules={[{ required: true, message: '请输入邮箱' }, { type: 'email', message: '请输入有效的邮箱地址' }]}><Input autoComplete="email" /></Form.Item>
      <Button type="primary" htmlType="submit" block loading={busy}>发送密码设置链接</Button>
    </Form>}
    <Typography.Paragraph className="mt-4 mb-0"><Link href="/login">返回登录</Link></Typography.Paragraph>
  </Card></main>;
}
