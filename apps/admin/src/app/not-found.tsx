import { Button, Result } from 'antd';

export default function NotFound() {
  return <main className="status-page"><Result status="404" title="页面不存在" subTitle="请检查地址，或返回工作台继续操作。" extra={<Button type="primary" href="/">返回工作台</Button>} /></main>;
}
