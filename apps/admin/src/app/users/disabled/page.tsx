import { redirect } from 'next/navigation';

export default function DisabledUsersPage() {
  redirect('/users?status=disabled');
}
