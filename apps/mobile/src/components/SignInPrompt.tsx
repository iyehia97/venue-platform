import { router } from 'expo-router';
import { useI18n } from '@/providers/I18nProvider';
import { EmptyState } from './ui';

export function SignInPrompt() {
  const { t } = useI18n();
  return (
    <EmptyState
      icon="person-circle-outline"
      title={t('auth.signInRequired')}
      hint={t('auth.signInRequiredBody')}
      action={{ label: t('common.signIn'), onPress: () => router.push('/auth/sign-in') }}
    />
  );
}
