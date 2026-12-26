import { Sidebar } from '@/components/Sidebar';
import { getViewer, isManager } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { redirect } from 'next/navigation';

export default async function MerchantLayout({ children }: { children: React.ReactNode }) {
  const v = await getViewer();
  if (!v.user) redirect('/login');
  const { t } = await getI18n();
  const manager = isManager(v.memberships);
  const links = [
    { href: '/merchant', label: t('nav.overview') },
    { href: '/merchant/reservations', label: t('nav.reservations') },
    { href: '/merchant/check-in', label: t('nav.checkIn') },
    ...(manager
      ? [
          { href: '/merchant/venues', label: t('nav.venues') },
          { href: '/merchant/availability', label: t('nav.availability') },
          { href: '/merchant/menu', label: t('nav.menus') },
          { href: '/merchant/team', label: t('nav.team') },
          { href: '/merchant/reports', label: t('nav.reports') },
        ]
      : []),
    ...(v.isAdmin ? [{ href: '/admin', label: t('nav.adminDashboard') }] : []),
  ];
  return (
    <div className="shell">
      <Sidebar title={t('nav.merchant')} links={links} />
      <main className="main">
        {v.memberships.some((m) => m.merchants?.status === 'pending') ? (
          <p className="notice">{t('overview.pendingApproval')}</p>
        ) : null}
        {children}
      </main>
    </div>
  );
}
