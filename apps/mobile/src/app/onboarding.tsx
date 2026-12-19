import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from '@/components/ui';
import { tap } from '@/lib/haptics';
import { useI18n } from '@/providers/I18nProvider';
import { ONBOARDING_KEY } from '@/lib/keys';
import { dark, radius } from '@/theme';

const SLIDES = [
  { icon: 'compass', title: 'onboarding.slide1Title', body: 'onboarding.slide1Body' },
  { icon: 'images', title: 'onboarding.slide2Title', body: 'onboarding.slide2Body' },
  { icon: 'notifications', title: 'onboarding.slide3Title', body: 'onboarding.slide3Body' },
] as const;

/** Always dark: it is the brand moment before the app follows the phone's theme. */
export default function Onboarding() {
  const { t, locale, setLocale } = useI18n();
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index]!;
  const last = index === SLIDES.length - 1;

  const finish = async (path: '/(tabs)' | '/auth/sign-up') => {
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
    router.replace('/(tabs)');
    if (path !== '/(tabs)') router.push(path);
  };

  return (
    <View style={[styles.flex, { backgroundColor: dark.background }]}>
      <LinearGradient colors={['#3A1208', '#140B09', dark.background]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
      <SafeAreaView style={styles.flex}>
        <View style={styles.top}>
          <Text variant="heading" style={{ color: '#fff' }}>{t('app.name')}<Text variant="heading" style={{ color: dark.accent }}>.</Text></Text>
          <Pressable accessibilityRole="button" onPress={() => void setLocale(locale === 'ar' ? 'en' : 'ar')}
            style={[styles.lang, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
            <Ionicons name="globe-outline" size={14} color="#fff" />
            <Text variant="caption" style={{ color: '#fff', fontWeight: '700' }}>{locale === 'ar' ? 'English' : 'العربية'}</Text>
          </Pressable>
        </View>

        <View style={styles.center}>
          <View style={[styles.ring, { borderColor: 'rgba(255,107,74,0.25)' }]}>
            <View style={[styles.orb, { backgroundColor: dark.accent }]}>
              <Ionicons name={slide.icon} size={54} color={dark.onAccent} />
            </View>
          </View>
        </View>

        <View style={styles.bottom}>
          <View style={styles.dots} accessibilityLabel={`${index + 1} / ${SLIDES.length}`}>
            {SLIDES.map((s, i) => (
              <View key={s.title} style={[styles.dot, { width: i === index ? 24 : 8, backgroundColor: i === index ? dark.accent : 'rgba(255,255,255,0.25)' }]} />
            ))}
          </View>
          <Text variant="display" style={{ color: '#fff' }}>{t(slide.title)}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16, lineHeight: 24 }}>{t(slide.body)}</Text>
          <View style={{ gap: 6, marginTop: 18 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => { tap(); if (last) void finish('/auth/sign-up'); else setIndex(index + 1); }}
              style={({ pressed }) => [styles.cta, { backgroundColor: pressed ? dark.accentPressed : dark.accent }]}
            >
              <Text variant="subheading" style={{ color: dark.onAccent, fontWeight: '700' }}>
                {last ? t('onboarding.getStarted') : t('common.continue')}
              </Text>
            </Pressable>
            <Button title={t('onboarding.browseAsGuest')} variant="ghost" full onPress={() => void finish('/(tabs)')} style={{ backgroundColor: 'transparent' }} />
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 8 },
  lang: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: radius.pill },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 220, height: 220, borderRadius: 110, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  orb: { width: 128, height: 128, borderRadius: 40, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] },
  bottom: { paddingHorizontal: 24, paddingBottom: 12, gap: 12 },
  dots: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  dot: { height: 8, borderRadius: 4 },
  cta: { height: 56, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
