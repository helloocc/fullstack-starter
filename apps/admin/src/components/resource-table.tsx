'use client';

import { Card, Empty, Pagination, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';

export function ResourceTable<T extends { id: string }>({ rows, columns, loading, page, total, onPageChange }: { rows: T[]; columns: TableColumnsType<T>; loading?: boolean; page?: number; total?: number; onPageChange?: (page: number) => void }) {
  return <>
    <Card className="table-card" bordered={false}>
      <Table<T> rowKey="id" columns={columns} dataSource={rows} loading={loading} pagination={false} scroll={{ x: 760 }} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" /> }} />
    </Card>
    {page !== undefined && total !== undefined && onPageChange && <div className="table-pagination"><Typography.Text type="secondary">共 {total} 条</Typography.Text><Pagination current={page} total={total} pageSize={20} showSizeChanger={false} onChange={onPageChange} /></div>}
  </>;
}
