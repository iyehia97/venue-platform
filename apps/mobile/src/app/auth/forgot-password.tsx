import { errorMessage } from '@venue/shared';
import { useState } from 'react';
import { Button, Input, Screen, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function ForgotPassword() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setLoading(true);
    setError(null);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (e) {
      setError(errorMessage(e, locale));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={[]} contentStyle={{ paddingTop: 28, gap: 18 }}>
      <Text variant="display">{t('auth.resetPassword')}</Text>
      {sent ? <Text>{t('auth.resetSent')}</Text> : (
        <>
          <Input icon="mail-outline" label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
          <Button title={t('common.continue')} loading={loading} disabled={!email.includes('@')} onPress={() => void submit()} />
        </>
      )}
    </Screen>
  );
}
