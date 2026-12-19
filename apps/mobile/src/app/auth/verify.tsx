import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { Button, Screen, Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function Verify() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Screen edges={[]} contentStyle={{ paddingTop: 36, gap: 18 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="mail-unread-outline" size={40} color={colors.accent} />
      </View>
      <Text variant="display">{t('auth.verifyTitle')}</Text>
      <Text muted>{t('auth.verifyBody', { email: email ?? '' })}</Text>
      <Button title={t('common.signIn')} onPress={() => router.replace('/auth/sign-in')} />
    </Screen>
  );
}
