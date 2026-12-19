import { redirect } from 'next/navigation';
import { getViewer } from '@/lib/auth';

export default async function Home() {
  const v = await getViewer();
  if (!v.user) redirect('/login');
  if (v.isAdmin) redirect('/admin');
  redirect('/merchant');
}
