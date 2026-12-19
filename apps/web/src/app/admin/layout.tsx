import { Sidebar } from '@/components/Sidebar';
import { requireAdmin } from '@/lib/auth';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const links = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/merchants', label: 'Merchants' },
    { href: '/admin/venues', label: 'Venues & featured' },
    { href: '/admin/customers', label: 'Customers' },
    { href: '/admin/reservations', label: 'Reservations' },
    { href: '/admin/reviews', label: 'Reviews & reports' },
    { href: '/admin/settings', label: 'Categories & settings' },
    { href: '/admin/audit', label: 'Audit log' },
  ];
  return <div className="shell"><Sidebar title="Admin" links={links} /><main className="main">{children}</main></div>;
}
