import { router } from 'expo-router';
import { Alert, Linking, StyleSheet, Switch, View } from 'react-native';
import { updateProfile } from '@/api/profile';
import { Button, Card, IconButton, ListRow, Screen, Segmented, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius, TAB_BAR_SPACE } from '@/theme';

export default function Profile() {
  const { t, locale, setLocale } = useI18n();
  const { colors } = useTheme();
  const { user, profile, signOut, refreshProfile } = useAuth();

  const changeLanguage = async (next: 'en' | 'ar') => {
    if (next === locale) return;
    const needsRestart = await setLocale(next);
    if (user) await updateProfile(user.id, { locale: next }).catch(() => undefined);
    if (needsRestart) {
      Alert.alert(next === 'ar' ? 'أعد تشغيل التطبيق' : 'Restart required',
        next === 'ar' ? 'اقفل التطبيق وافتحه تاني عشان الاتجاه يتغير من اليمين للشمال.' : 'Close and reopen the app to apply the layout direction.');
    }
  };

  const prefs = profile?.notification_prefs ?? {};
  const togglePref = async (key: string) => {
    if (!user) return;
    await updateProfile(user.id, { notification_prefs: { ...prefs, [key]: !prefs[key] } });
    await refreshProfile();
  };

  const displayName = profile?.full_name || user?.email || t('profile.guestTitle');
  const initials = (profile?.full_name || user?.email || '?').split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  const prefKeys = ['reservation_updates', 'reminders', 'marketing'] as const;

  return (
    <Screen bottomInset={TAB_BAR_SPACE} contentStyle={{ gap: 26 }}>
      <Text variant="title" accessibilityRole="header">{t('profile.title')}</Text>

      {user ? (
        <View style={styles.hero}>
          <View style={[styles.avatar, { backgroundColor: colors.accent }]}>
            <Text variant="title" style={{ color: colors.onAccent }}>{initials}</Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" numberOfLines={1}>{displayName}</Text>
            <Text variant="caption" muted numberOfLines={1}>{user.email}</Text>
          </View>
          <IconButton icon="create-outline" label={t('profile.editProfile')} onPress={() => router.push('/profile-edit')} />
        </View>
      ) : (
        <Card style={{ backgroundColor: colors.primary, borderColor: colors.primary }}>
          <Text variant="heading" style={{ color: colors.onPrimary }}>{t('profile.guestTitle')}</Text>
          <Text style={{ color: colors.onPrimary, opacity: 0.8 }}>{t('auth.signInRequiredBody')}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
            <Button title={t('common.signIn')} variant="accent" size="sm" onPress={() => router.push('/auth/sign-in')} />
            <Button title={t('auth.createAccount')} variant="outline" size="sm" onPress={() => router.push('/auth/sign-up')}
              style={{ borderColor: 'rgba(255,255,255,0.3)' }} />
          </View>
        </Card>
      )}

      {user ? (
        <Group title={t('profile.account')}>
          <ListRow icon="person-outline" label={t('profile.personalInfo')} onPress={() => router.push('/profile-edit')} />
          <ListRow icon="calendar-outline" label={t('profile.reservationHistory')} onPress={() => router.push('/(tabs)/reservations')} />
          <ListRow icon="heart-outline" label={t('profile.favoritePlaces')} onPress={() => router.push('/(tabs)/favorites')} />
          <ListRow icon="notifications-outline" label={t('notifications.title')} onPress={() => router.push('/notifications')} last />
        </Group>
      ) : null}

      <Group title={t('profile.language')}>
        <View style={{ paddingVertical: 12 }}>
          <Segmented
            value={locale}
            onChange={(k) => void changeLanguage(k)}
            options={[{ key: 'en', label: 'English' }, { key: 'ar', label: 'العربية' }]}
          />
        </View>
      </Group>

      {user ? (
        <Group title={t('profile.notifications')}>
          {prefKeys.map((k, i) => (
            <ListRow
              key={k}
              icon={k === 'reservation_updates' ? 'checkmark-done-outline' : k === 'reminders' ? 'alarm-outline' : 'pricetag-outline'}
              label={t(k === 'reservation_updates' ? 'profile.prefReservationUpdates' : k === 'reminders' ? 'profile.prefReminders' : 'profile.prefMarketing')}
              last={i === prefKeys.length - 1}
              right={<Switch value={Boolean(prefs[k])} onValueChange={() => void togglePref(k)} trackColor={{ true: colors.accent, false: colors.border }} thumbColor="#FFFFFF" ios_backgroundColor={colors.border} />}
            />
          ))}
        </Group>
      ) : null}

      <Group title={t('profile.support')}>
        <ListRow icon="shield-checkmark-outline" label={t('profile.privacy')} onPress={() => void Linking.openURL('https://example.com/privacy')} />
        <ListRow icon="help-circle-outline" label={t('profile.help')} onPress={() => void Linking.openURL('mailto:support@example.com')} last={!user} />
        {user ? <ListRow icon="log-out-outline" label={t('common.signOut')} danger onPress={() => void signOut()} last /> : null}
      </Group>
    </Screen>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors, dark } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" muted style={{ paddingHorizontal: 4 }}>{title}</Text>
      <View style={[styles.group, { backgroundColor: colors.card, borderColor: dark ? colors.border : 'transparent' }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  group: { borderRadius: radius.lg, paddingHorizontal: 14, borderWidth: StyleSheet.hairlineWidth },
});
