import { LanguageSwitch } from '@/components/LanguageSwitch';
import { getI18n } from '@/lib/i18n';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const { locale, t } = await getI18n();
  return (
    <main className="auth card stack">
      <h1>{t('login.title')}</h1>
      <p className="muted">{t('login.subtitle')}</p>
      {/* key: an error message from the previous language must not survive a language switch */}
      <LoginForm key={locale} labels={{ email: t('common.email'), password: t('login.password'), submit: t('login.submit'), submitting: t('login.submitting') }} />
      <LanguageSwitch />
    </main>
  );
}
