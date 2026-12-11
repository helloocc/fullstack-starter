'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@starter/api-client';
import { PERMISSIONS } from '@starter/shared';
import { roleInput, userInput, userUpdateInput } from '@starter/validators';
import { PageTabs, Shell, useAccess } from '@/components/shell';
import { ResourceTable } from '@/components/resource-table';
import type { Audit, Page, Permission, Role, User } from '@/lib/types';
import type { TableColumnsType } from 'antd';
import { Alert, Button, Card, Checkbox, DatePicker, Descriptions, Form, Input, Modal, Select, Space, Tag, Typography, message } from 'antd';
import { DeleteOutlined, EditOutlined, MailOutlined, PlusOutlined, SafetyCertificateOutlined, UserSwitchOutlined } from '@ant-design/icons';

const labels: Record<string, string> = { users: '用户管理', roles: '角色管理', permissions: '权限管理', 'audit-logs': '操作日志' };
const fieldLabels: Record<string, string> = { name: '名称', username: '用户名', email: '邮箱', password: '密码', description: '描述', key: '编码' };
type Item = User | Role | Audit | Permission;
const isUser = (item: Item): item is User => 'email' in item;
const isRole = (item: Item): item is Role => 'permissions' in item;
const isAudit = (item: Item): item is Audit => 'action' in item;

export default function ManagementSection({ section, subsection = '', initialStatus = '' }: { section: 'users' | 'roles' | 'permissions' | 'audit-logs'; subsection?: string; initialStatus?: string }) {
  const { can } = useAccess();
  const [items, setItems] = useState<Item[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(initialStatus);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Item | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [audit, setAudit] = useState<Audit | null>(null);
  const [assignment, setAssignment] = useState<{ kind: 'user' | 'role'; id: string; selected: string[] } | null>(null);
  const [filter, setFilter] = useState({ module: '', action: '', userId: '', from: '', to: '' });
  const [msg, holder] = message.useMessage();

  const refresh = useCallback(async () => {
    if (!['users', 'roles', 'permissions', 'audit-logs'].includes(section)) return;
    setLoading(true);
    try {
      const query = new URLSearchParams({ page: String(page), search,
        ...(section === 'users' ? { status } : {}),
        ...(section === 'audit-logs' ? { ...filter, ...(subsection === 'auth' ? { module: 'auth' } : {}) } : {}),
      });
      const result = await api<Page<Item> | Item[]>(`/${section}?${query}`);
      if (Array.isArray(result)) { setItems(result); setTotal(result.length); }
      else { setItems(result.items); setTotal(result.total); }
      setError('');
    } catch (cause) { setError((cause as Error).message); }
    finally { setLoading(false); }
  }, [section, subsection, page, search, status, filter]);

  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => {
    if (section === 'users' || section === 'roles') api<Role[]>('/roles').then(setRoles).catch(() => {});
    if (section === 'roles') api<Permission[]>('/permissions').then(setPermissions).catch(() => {});
  }, [section]);

  const mutate = async (path: string, method: string, data?: unknown, successMessage = '操作成功') => {
    try {
      await api(path, { method, body: data === undefined ? undefined : JSON.stringify(data) });
      setFormOpen(false); setEditing(null); setAssignment(null);
      msg.success(successMessage);
      await refresh();
    } catch (cause) { setError((cause as Error).message); }
  };
  const remove = (path: string) => Modal.confirm({ title: '确认删除', content: '删除后无法恢复，确定继续吗？', okText: '删除', okButtonProps: { danger: true }, cancelText: '取消', onOk: () => mutate(path, 'DELETE') });

  const columns: TableColumnsType<Item> = section === 'users' ? [
    { title: '姓名', dataIndex: 'name' },
    { title: '用户名', dataIndex: 'username', render: (value: string) => value || '—' },
    { title: '邮箱', dataIndex: 'email' },
    { title: '状态', render: (_, item) => isUser(item) && <Tag color={item.disabled ? 'error' : 'success'}>{item.disabled ? '禁用' : '正常'}</Tag> },
    { title: '角色', render: (_, item) => isUser(item) && (item.roles.map((entry) => entry.role.name).join('、') || '—') },
    { title: '操作', render: (_, item) => isUser(item) && <Space size="small">
      {can(PERMISSIONS.users.update) && <><Button type="link" size="small" onClick={() => mutate(`/users/${item.id}`, 'PUT', { disabled: !item.disabled })}>{item.disabled ? '启用' : '禁用'}</Button><Button type="link" size="small" icon={<EditOutlined />} onClick={() => { setEditing(item); setFormOpen(true); }}>编辑</Button><Button type="link" size="small" icon={<UserSwitchOutlined />} onClick={() => setAssignment({ kind: 'user', id: item.id, selected: item.roles.map((entry) => entry.role.id) })}>分配角色</Button><Button type="link" size="small" icon={<MailOutlined />} onClick={() => void mutate(`/users/${item.id}/password-reset`, 'POST', undefined, '密码设置链接已发送')}>发送设置链接</Button></>}
      {can(PERMISSIONS.users.delete) && <Button danger type="link" size="small" icon={<DeleteOutlined />} onClick={() => remove(`/users/${item.id}`)}>删除</Button>}
    </Space> },
  ] : section === 'roles' ? [
    { title: '名称', dataIndex: 'name' }, { title: '编码', dataIndex: 'key' },
    { title: '描述', dataIndex: 'description', render: (value: string) => value || '—' },
    { title: '操作', render: (_, item) => isRole(item) && <Space size="small">
      {can(PERMISSIONS.roles.update) && <><Button type="link" size="small" icon={<EditOutlined />} onClick={() => { setEditing(item); setFormOpen(true); }}>编辑</Button><Button type="link" size="small" icon={<SafetyCertificateOutlined />} onClick={() => setAssignment({ kind: 'role', id: item.id, selected: item.permissions.map((entry) => entry.permission.id) })}>配置权限</Button></>}
      {can(PERMISSIONS.roles.delete) && <Button danger type="link" size="small" icon={<DeleteOutlined />} onClick={() => remove(`/roles/${item.id}`)}>删除</Button>}
    </Space> },
  ] : section === 'permissions' ? [
    { title: '模块', dataIndex: 'module' }, { title: '编码', dataIndex: 'key' }, { title: '名称', dataIndex: 'name' },
  ] : [
    { title: '时间', dataIndex: 'createdAt', render: (value: string) => new Date(value).toLocaleString() },
    { title: '用户', dataIndex: 'userId', render: (value: string) => value || '—' },
    { title: '模块', dataIndex: 'module' },
    { title: '动作', dataIndex: 'action', render: (value: string) => <Tag color={value === 'delete' ? 'error' : value === 'create' ? 'success' : 'processing'}>{value}</Tag> },
    { title: '资源', render: (_, item) => isAudit(item) && <Button type="link" size="small" onClick={() => setAudit(item)}>{item.resourceId || '查看详情'}</Button> },
  ];

  const canCreate = section === 'users' ? can(PERMISSIONS.users.create) : section === 'roles' && can(PERMISSIONS.roles.create);

  return <Shell>{holder}
    {canCreate && <div className="page-heading"><Button type="primary" icon={<PlusOutlined />} onClick={() => { setEditing(null); setFormOpen(true); }}>新增</Button></div>}
    <PageTabs />
    {error && <Alert className="mb-4" type="error" showIcon message="操作失败" description={error} closable onClose={() => setError('')} />}
    {section === 'users' && <Card className="filter-card" bordered={false}><Space wrap><Input.Search allowClear placeholder="搜索名称、用户名或邮箱" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} style={{ width: 280 }} />{!subsection && <Select allowClear placeholder="全部状态" value={status || undefined} onChange={(value) => { setStatus(value || ''); setPage(1); }} options={[{ value: 'active', label: '正常' }, { value: 'disabled', label: '禁用' }]} style={{ width: 140 }} />}</Space></Card>}
    {section === 'audit-logs' && <Card className="filter-card" bordered={false}><Space wrap><Input placeholder="用户 ID" value={filter.userId} onChange={(event) => { setFilter({ ...filter, userId: event.target.value }); setPage(1); }} /><Input placeholder="模块" value={filter.module} onChange={(event) => { setFilter({ ...filter, module: event.target.value }); setPage(1); }} /><Input placeholder="动作" value={filter.action} onChange={(event) => { setFilter({ ...filter, action: event.target.value }); setPage(1); }} /><DatePicker.RangePicker onChange={(_, values) => { setFilter({ ...filter, from: values[0] || '', to: values[1] || '' }); setPage(1); }} /></Space></Card>}
    <ResourceTable<Item> rows={items} columns={columns} loading={loading} {...(['users', 'audit-logs'].includes(section) ? { page, total, onPageChange: setPage } : {})} />
    <EntityModal section={section} editing={editing} open={formOpen} onCancel={() => setFormOpen(false)} onSubmit={(data) => mutate(editing ? `/${section}/${editing.id}` : `/${section}`, editing ? 'PUT' : 'POST', data)} permissions={permissions.length} />
    <Modal title="操作详情" open={!!audit} onCancel={() => setAudit(null)} footer={null}><Descriptions column={1} items={audit ? Object.entries(audit).map(([key, value]) => ({ key, label: fieldLabels[key] || key, children: String(value ?? '—') })) : []} /></Modal>
    <AssignmentModal assignment={assignment} roles={roles} permissions={permissions} onCancel={() => setAssignment(null)} onSave={(selected) => assignment && mutate(assignment.kind === 'user' ? `/users/${assignment.id}/roles` : `/roles/${assignment.id}/permissions`, 'PUT', assignment.kind === 'user' ? { roleIds: selected } : { permissionIds: selected })} />
  </Shell>;
}

function EntityModal({ section, editing, open, onCancel, onSubmit, permissions }: { section: string; editing: Item | null; open: boolean; onCancel: () => void; onSubmit: (data: Record<string, unknown>) => Promise<void>; permissions: number }) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const fields = section === 'roles' ? ['name', 'key', 'description'] : editing ? ['name', 'username'] : ['name', 'username', 'email', 'password'];
  const inputSchema = section === 'roles' ? roleInput : editing ? userUpdateInput : userInput;
  useEffect(() => { if (open) form.setFieldsValue(editing && (isUser(editing) || isRole(editing)) ? editing : { name: '', key: '', description: '', username: '', email: '', password: '' }); }, [open, editing, form]);
  return <Modal title={`${editing ? '编辑' : '新增'}${labels[section]?.replace('管理', '')}`} open={open} onCancel={onCancel} destroyOnClose footer={null}><Form form={form} layout="vertical" onFinish={async (values: Record<string, unknown>) => {
    const result = inputSchema.safeParse(values);
    if (!result.success) { form.setFields(result.error.issues.map((issue) => ({ name: issue.path, errors: [issue.message] }))); return; }
    setSaving(true);
    try { await onSubmit(result.data); } finally { setSaving(false); }
  }}>
    {fields.map((key) => <Form.Item key={key} name={key} label={fieldLabels[key]} rules={key === 'password' ? [{ required: true, message: '请输入密码' }, { min: 6, message: '密码至少 6 位' }] : key !== 'description' ? [{ required: true, message: `请输入${fieldLabels[key]}` }] : []}>{key === 'description' ? <Input.TextArea autoSize /> : <Input type={key === 'password' ? 'password' : 'text'} />}</Form.Item>)}
    {section === 'roles' && <Typography.Text type="secondary">当前系统共有 {permissions} 个可用权限</Typography.Text>}
    <Button type="primary" htmlType="submit" loading={saving} block>保存</Button>
  </Form></Modal>;
}

function AssignmentModal({ assignment, roles, permissions, onCancel, onSave }: { assignment: { kind: 'user' | 'role'; id: string; selected: string[] } | null; roles: Role[]; permissions: Permission[]; onCancel: () => void; onSave: (selected: string[]) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  useEffect(() => setSelected(assignment?.selected || []), [assignment]);
  const options = assignment?.kind === 'user' ? roles.map((item) => ({ label: `${item.name} · ${item.key}`, value: item.id })) : permissions.map((item) => ({ label: `${item.module} · ${item.name}`, value: item.id }));
  return <Modal title={assignment?.kind === 'user' ? '分配角色' : '配置权限'} open={!!assignment} onCancel={onCancel} onOk={() => onSave(selected)} okText="保存" cancelText="取消"><Checkbox.Group className="assignment-options" options={options} value={selected} onChange={(values) => setSelected(values as string[])} /></Modal>;
}

