import { Card, Empty } from 'antd';
import { Shell } from '@/components/shell';

export default function BusinessPage() {
  return <Shell><Card bordered={false} className="business-placeholder"><Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无业务模块" /></Card></Shell>;
}
