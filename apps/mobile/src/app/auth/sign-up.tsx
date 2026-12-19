import { errorMessage, signUpSchema, spacing } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Input, Screen, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export default function SignUp() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { signUp } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', phone: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  const submit = async () => {
    setError(null);
    const parsed = signUpSchema.safeParse(form);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const i of parsed.error.issues) {
        const key = String(i.path[0]);
        map[key] = i.message === 'weak_password' ? t('auth.weakPassword') : t('errors.invalid_input');
      }
      setErrors(map);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      const { needsVerification } = await signUp({ ...parsed.data, phone: parsed.data.phone || undefined, locale });
      if (needsVerification) router.replace({ pathname: '/auth/verify', params: { email: parsed.data.email } });
      else router.back();
    } catch (e) {
      setError(errorMessage(e, locale));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen edges={[]} contentStyle={{ paddingTop: 28, gap: 16 }}>
      <View style={{ gap: 6, marginBottom: 8 }}>
        <Text variant="display">{t('auth.createAccount')}</Text>
        <Text muted>{t('app.tagline')}</Text>
      </View>
      <Input icon="person-outline" label={t('auth.fullName')} value={form.fullName} onChangeText={set('fullName')} autoComplete="name" error={errors.fullName} />
      <Input icon="mail-outline" label={t('auth.email')} value={form.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" autoComplete="email" error={errors.email} />
      <Input icon="call-outline" label={t('auth.phone')} value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" autoComplete="tel" error={errors.phone} />
      <Input icon="lock-closed-outline" label={t('auth.password')} value={form.password} onChangeText={set('password')} secureTextEntry autoComplete="new-password" error={errors.password} />
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={t('auth.createAccount')} loading={loading} onPress={() => void submit()} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs }}>
        <Text muted>{t('auth.haveAccount')}</Text>
        <Button title={t('common.signIn')} variant="ghost" onPress={() => router.replace('/auth/sign-in')} />
      </View>
    </Screen>
  );
}
