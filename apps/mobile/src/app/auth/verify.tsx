import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Screen, Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function Verify() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Screen edges={[]}>
      <Ionicons name="mail-unread-outline" size={56} color={colors.accent} />
      <Text variant="title">{t('auth.verifyTitle')}</Text>
      <Text>{t('auth.verifyBody', { email: email ?? '' })}</Text>
      <Button title={t('common.signIn')} onPress={() => router.replace('/auth/sign-in')} />
    </Screen>
  );
}
