import { errorMessage, nameSchema, phoneSchema } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { updateProfile } from '@/api/profile';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Button, Input, Screen, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

/** Personal information + profile completion. */
export default function ProfileEdit() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user, profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!user) return <Screen><SignInPrompt /></Screen>;

  const save = async () => {
    setError(null);
    if (!nameSchema.safeParse(name).success || (phone && !phoneSchema.safeParse(phone).success)) {
      setError(t('errors.invalid_input'));
      return;
    }
    setSaving(true);
    try {
      await updateProfile(user.id, { full_name: name.trim(), phone: phone.trim() || null });
      await refreshProfile();
      router.back();
    } catch (e) {
      setError(errorMessage(e, locale));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={[]} contentStyle={{ paddingTop: 20, gap: 16 }}>
      {!profile?.phone ? <Text muted>{t('auth.completeProfile')}</Text> : null}
      <Input icon="person-outline" label={t('auth.fullName')} value={name} onChangeText={setName} autoComplete="name" />
      <Input icon="call-outline" label={t('auth.phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Input icon="mail-outline" label={t('auth.email')} value={user.email ?? ''} editable={false} />
      {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
      <Button title={t('common.save')} loading={saving} onPress={() => void save()} />
    </Screen>
  );
}
