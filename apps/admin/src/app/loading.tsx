import { Skeleton } from 'antd';

export default function Loading() {
  return <main className="route-loading" aria-label="页面加载中"><Skeleton active paragraph={{ rows: 5 }} /></main>;
}
