import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';

export default async function AdminOverview() {
  const { supabase } = await requireAdmin();
  const c = async (table: string, eq?: [string, string]) => {
    const base = supabase.from(table).select('*', { count: 'exact', head: true });
    const { count } = eq ? await base.eq(eq[0], eq[1]) : await base;
    return count ?? 0;
  };
  const [merchants, pendingMerchants, venues, customers, reservations, pending, openReports] = await Promise.all([
    c('merchants'), c('merchants', ['status', 'pending']), c('branches', ['status', 'published']),
    c('profiles'), c('reservations'), c('reservations', ['status', 'pending']), c('review_reports', ['status', 'open']),
  ]);
  const stats: [string, number, string?][] = [
    ['Merchants', merchants, '/admin/merchants'], ['Awaiting approval', pendingMerchants, '/admin/merchants?status=pending'],
    ['Published venues', venues, '/admin/venues'], ['Users', customers, '/admin/customers'],
    ['Reservations (all time)', reservations, '/admin/reservations'], ['Pending reservations', pending, '/admin/reservations?status=pending'],
    ['Open review reports', openReports, '/admin/reviews'],
  ];
  return (
    <div className="stack">
      <h1>Platform overview</h1>
      <div className="grid">
        {stats.map(([label, n, href]) => (
          <Link key={label} href={href ?? '#'} className="card stat" style={{ textDecoration: 'none' }}><div className="value">{n}</div><div className="label">{label}</div></Link>
        ))}
      </div>
    </div>
  );
}
