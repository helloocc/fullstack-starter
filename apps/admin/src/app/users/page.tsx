import ManagementSection from '@/components/management-section';
export default async function UsersPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <ManagementSection section="users" initialStatus={status === 'disabled' ? 'disabled' : ''} />;
}
