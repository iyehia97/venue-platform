import { errorMessage, signInSchema, spacing } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Input, Screen, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function SignIn() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    if (!signInSchema.safeParse({ email, password }).success) {
      setError(t('errors.invalid_input'));
      return;
    }
    setLoading(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
      router.back();
    } catch (e) {
      const msg = (e as { message?: string }).message ?? '';
      setError(/invalid login/i.test(msg) ? t('auth.invalidCredentials') : errorMessage(e, locale));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={[]}>
      <Text variant="title">{t('auth.welcome')}</Text>
      <Input label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Input label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={t('common.signIn')} loading={loading} onPress={() => void submit()} />
      <Button title={t('auth.forgotPassword')} variant="ghost" onPress={() => router.push('/auth/forgot-password')} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs }}>
        <Text muted>{t('auth.noAccount')}</Text>
        <Button title={t('auth.createAccount')} variant="ghost" onPress={() => router.replace('/auth/sign-up')} />
      </View>
    </Screen>
  );
}
