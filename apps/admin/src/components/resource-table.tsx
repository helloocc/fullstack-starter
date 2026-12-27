'use client';

import { Card, Empty, Pagination, Spin, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import type { ReactNode } from 'react';

export function ResourceTable<T extends { id: string }>({ rows, columns, loading, page, total, onPageChange, renderMobileCard }: { rows: T[]; columns: TableColumnsType<T>; loading?: boolean; page?: number; total?: number; onPageChange?: (page: number) => void; renderMobileCard?: (row: T) => ReactNode }) {
  return <>
    <Card className={renderMobileCard ? 'table-card desktop-table' : 'table-card'} bordered={false}>
      <Table<T> rowKey="id" columns={columns} dataSource={rows} loading={loading} pagination={false} scroll={{ x: 760 }} locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" /> }} />
    </Card>
    {renderMobileCard && <div className="mobile-card-list" aria-live="polite"><Spin spinning={!!loading}>{rows.length ? rows.map((row) => <div className="mobile-list-card" key={row.id}>{renderMobileCard(row)}</div>) : <div className="mobile-list-empty">{!loading && <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无数据" />}</div>}</Spin></div>}
    {page !== undefined && total !== undefined && onPageChange && <div className="table-pagination"><Typography.Text type="secondary">共 {total} 条</Typography.Text><Pagination className="desktop-pagination" current={page} total={total} pageSize={20} showSizeChanger={false} onChange={onPageChange} /><Pagination className="mobile-pagination" simple current={page} total={total} pageSize={20} showSizeChanger={false} onChange={onPageChange} /></div>}
  </>;
}
