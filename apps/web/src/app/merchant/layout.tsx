import { Sidebar } from '@/components/Sidebar';
import { getViewer, isManager } from '@/lib/auth';
import { redirect } from 'next/navigation';

export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  if (!v.user) redirect('/login');
  const manager = isManager(v.memberships);
  const links = [
    { href: '/merchant', label: 'Overview' },
    { href: '/merchant/reservations', label: 'Reservations' },
    { href: '/merchant/check-in', label: 'Scan entry code' },
    ...(manager
      ? [
          { href: '/merchant/venues', label: 'Venues' },
          { href: '/merchant/availability', label: 'Availability & policies' },
          { href: '/merchant/menu', label: 'Menus' },
          { href: '/merchant/team', label: 'Team' },
          { href: '/merchant/reports', label: 'Reports' },
        ]
      : []),
    ...(v.isAdmin ? [{ href: '/admin', label: 'Admin dashboard' }] : []),
  ];
  return (
    <div className="shell">
      <Sidebar title="Merchant" links={links} />
      <main className="main">
        {v.memberships.some((m) => m.merchants?.status === 'pending') ? (
          <p className="notice">Your merchant account is waiting for platform approval. You can set up venues now; they become visible to customers once approved.</p>
        ) : null}
        {children}
      </main>
    </div>
  );
}
