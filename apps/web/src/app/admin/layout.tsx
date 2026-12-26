import { Sidebar } from '@/components/Sidebar';
import { requireAdmin } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const { t } = await getI18n();
  const links = [
    { href: '/admin', label: t('nav.overview') },
    { href: '/admin/merchants', label: t('nav.merchants') },
    { href: '/admin/venues', label: t('nav.venuesFeatured') },
    { href: '/admin/customers', label: t('nav.customers') },
    { href: '/admin/reservations', label: t('nav.reservations') },
    { href: '/admin/reviews', label: t('nav.reviewsReports') },
    { href: '/admin/settings', label: t('nav.categoriesSettings') },
    { href: '/admin/audit', label: t('nav.auditLog') },
  ];
  return <div className="shell"><Sidebar title={t('nav.admin')} links={links} /><main className="main">{children}</main></div>;
}
