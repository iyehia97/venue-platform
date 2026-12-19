import { errorMessage, signInSchema, spacing } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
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
    <Screen edges={[]} contentStyle={{ paddingTop: 28, gap: 18 }}>
      <View style={{ gap: 6, marginBottom: 8 }}>
        <Text variant="display">{t('auth.welcome')}</Text>
        <Text muted>{t('app.tagline')}</Text>
      </View>
      <Input icon="mail-outline" label={t('auth.email')} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Input icon="lock-closed-outline" label={t('auth.password')} value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Pressable accessibilityRole="link" onPress={() => router.push('/auth/forgot-password')} hitSlop={8} style={{ alignSelf: 'flex-end' }}>
        <Text variant="caption" style={{ fontWeight: '700' }}>{t('auth.forgotPassword')}</Text>
      </Pressable>
      <Button title={t('common.signIn')} loading={loading} onPress={() => void submit()} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs }}>
        <Text muted>{t('auth.noAccount')}</Text>
        <Button title={t('auth.createAccount')} variant="ghost" onPress={() => router.replace('/auth/sign-up')} />
      </View>
    </Screen>
  );
}
