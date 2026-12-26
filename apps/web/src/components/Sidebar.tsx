import Link from 'next/link';
import { signOut } from '@/app/login/actions';
import { getI18n } from '@/lib/i18n';
import { LanguageSwitch } from './LanguageSwitch';

export async function Sidebar({ links, title }: { links: { href: string; label: string }[]; title: string }) {
  const { t } = await getI18n();
  return (
    <nav className="sidebar" aria-label={title}>
      <div className="brand">{t('brand')} · {title}</div>
      {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
      <div className="spacer" />
      <LanguageSwitch />
      <form action={signOut}><button className="btn secondary">{t('nav.signOut')}</button></form>
    </nav>
  );
}
