import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Tabs } from 'expo-router/tabs';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { tap } from '@/lib/haptics';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { elevation } from '@/theme';
import { fontFamilyFor } from '@/theme/fonts';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const icon = (name: string) =>
  function TabIcon({ color, focused }: { color: unknown; focused: boolean; size: number }) {
    return (
      <View style={styles.iconWrap}>
        <Ionicons name={(focused ? name : `${name}-outline`) as IconName} color={color as string} size={23} />
      </View>
    );
  };

export default function TabsLayout() {
  const { t, locale } = useI18n();
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 12);
  return (
    <Tabs
      screenListeners={{ tabPress: () => tap() }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fontFamilyFor(locale, '600'), fontSize: 11, lineHeight: 14, marginTop: 3 },
        tabBarIconStyle: { marginTop: 0 },
        tabBarStyle: [
          styles.bar,
          { bottom, borderColor: colors.border, backgroundColor: Platform.OS === 'ios' ? 'transparent' : colors.card },
          !dark && elevation.floating,
        ],
        tabBarItemStyle: styles.item,
        tabBarBackground: () =>
          Platform.OS === 'ios' ? (
            <BlurView tint={dark ? 'dark' : 'light'} intensity={80} style={[StyleSheet.absoluteFill, styles.blur, { backgroundColor: colors.tabBar }]} />
          ) : null,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.home'), tabBarIcon: icon('home') }} />
      <Tabs.Screen name="explore" options={{ title: t('tabs.explore'), tabBarIcon: icon('compass') }} />
      <Tabs.Screen name="reservations" options={{ title: t('tabs.reservations'), tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="favorites" options={{ title: t('tabs.favorites'), tabBarIcon: icon('heart') }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon('person') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    marginHorizontal: 16,
    height: 70,
    paddingBottom: 0,
    paddingTop: 0,
    borderRadius: 35,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: Platform.OS === 'ios' ? 'hidden' : 'visible',
  },
  blur: { borderRadius: 35, overflow: 'hidden' },
  item: { paddingTop: 4, paddingBottom: 4 },
  iconWrap: { alignItems: 'center', justifyContent: 'center' },
});
