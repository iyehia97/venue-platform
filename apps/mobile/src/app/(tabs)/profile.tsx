import { Ionicons } from '@expo/vector-icons';
import { spacing } from '@venue/shared';
import { router, type Href } from 'expo-router';
import { Alert, Linking, Pressable, StyleSheet, Switch, View } from 'react-native';
import { updateProfile } from '@/api/profile';
import { Button, Card, Chip, Screen, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function Profile() {
  const { t, locale, setLocale } = useI18n();
  const { colors } = useTheme();
  const { user, profile, signOut, refreshProfile } = useAuth();

  const changeLanguage = async (next: 'en' | 'ar') => {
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

  return (
    <Screen>
      <Text variant="title" accessibilityRole="header">{t('profile.title')}</Text>
      {user ? (
        <Card>
          <Text variant="heading">{profile?.full_name || user.email}</Text>
          <Text muted>{user.email}</Text>
          <Button title={t('profile.personalInfo')} variant="secondary" onPress={() => router.push('/profile-edit')} />
        </Card>
      ) : (
        <Card>
          <Text>{t('auth.signInRequiredBody')}</Text>
          <Button title={t('common.signIn')} onPress={() => router.push('/auth/sign-in')} />
        </Card>
      )}

      {user ? (
        <Card>
          <Row icon="calendar-outline" label={t('profile.reservationHistory')} href="/(tabs)/reservations" />
          <Row icon="heart-outline" label={t('profile.favoritePlaces')} href="/(tabs)/favorites" />
          <Row icon="notifications-outline" label={t('notifications.title')} href="/notifications" />
        </Card>
      ) : null}

      <Card>
        <Text variant="heading">{t('profile.language')}</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Chip label="English" selected={locale === 'en'} onPress={() => void changeLanguage('en')} />
          <Chip label="العربية" selected={locale === 'ar'} onPress={() => void changeLanguage('ar')} />
        </View>
      </Card>

      {user ? (
        <Card>
          <Text variant="heading">{t('profile.notifications')}</Text>
          {(['reservation_updates', 'reminders', 'marketing'] as const).map((k) => (
            <View key={k} style={styles.row}>
              <Text style={{ flex: 1 }}>{t(k === 'reservation_updates' ? 'profile.prefReservationUpdates' : k === 'reminders' ? 'profile.prefReminders' : 'profile.prefMarketing')}</Text>
              <Switch value={Boolean(prefs[k])} onValueChange={() => void togglePref(k)} trackColor={{ true: colors.accent }} />
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Row icon="shield-checkmark-outline" label={t('profile.privacy')} onPress={() => void Linking.openURL('https://example.com/privacy')} />
        <Row icon="help-circle-outline" label={t('profile.help')} onPress={() => void Linking.openURL('mailto:support@example.com')} />
      </Card>

      {user ? <Button title={t('common.signOut')} variant="danger" onPress={() => void signOut()} /> : null}
    </Screen>
  );
}

function Row({ icon, label, href, onPress }: { icon: IconName; label: string; href?: Href; onPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress ?? (() => href && router.push(href))} style={styles.row}>
      <Ionicons name={icon} size={22} color={colors.primary} />
      <Text style={{ flex: 1 }}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 44 },
});
