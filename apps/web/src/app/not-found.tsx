import Link from 'next/link';
import { getI18n } from '@/lib/i18n';

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="card stack auth">
      <h1>{t('notFound.title')}</h1>
      <p className="muted">{t('notFound.body')}</p>
      <div><Link className="btn" href="/">{t('notFound.home')}</Link></div>
    </div>
  );
}
