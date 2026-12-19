import Link from 'next/link';
import { signOut } from '@/app/login/actions';

export function Sidebar({ links, title }: { links: { href: string; label: string }[]; title: string }) {
  return (
    <nav className="sidebar" aria-label={title}>
      <div className="brand">Venue · {title}</div>
      {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
      <div className="spacer" />
      <form action={signOut}><button className="btn secondary" style={{ color: '#fff', width: '100%' }}>Sign out</button></form>
    </nav>
  );
}
