'use client';

import { useEffect } from 'react';
import { Button, Result } from 'antd';

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="status-page"><Result status="500" title="页面加载失败" subTitle="发生了意外错误，请重试。" extra={<Button type="primary" onClick={() => retry()}>重试</Button>} /></main>;
}
