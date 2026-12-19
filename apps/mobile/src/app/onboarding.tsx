import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { palette, spacing } from '@venue/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { ONBOARDING_KEY } from '@/lib/keys';

const SLIDES = [
  { icon: 'compass-outline', title: 'onboarding.slide1Title', body: 'onboarding.slide1Body' },
  { icon: 'images-outline', title: 'onboarding.slide2Title', body: 'onboarding.slide2Body' },
  { icon: 'notifications-outline', title: 'onboarding.slide3Title', body: 'onboarding.slide3Body' },
] as const;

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
    <SafeAreaView style={[styles.flex, { backgroundColor: palette.navy800 }]}>
      <View style={styles.top}>
        <Button
          title={locale === 'ar' ? 'English' : 'العربية'}
          variant="ghost"
          onPress={() => void setLocale(locale === 'ar' ? 'en' : 'ar')}
          style={{ alignSelf: 'flex-end' }}
        />
      </View>
      <View style={styles.center}>
        <Ionicons name={slide.icon} size={72} color={palette.gold500} />
        <Text variant="title" style={[styles.text, { color: palette.white }]}>{t(slide.title)}</Text>
        <Text style={[styles.text, { color: palette.gold200 }]}>{t(slide.body)}</Text>
        <View style={styles.dots} accessibilityLabel={`${index + 1} / ${SLIDES.length}`}>
          {SLIDES.map((s, i) => (
            <View key={s.title} style={[styles.dot, { backgroundColor: i === index ? palette.gold500 : palette.navy600 }]} />
          ))}
        </View>
      </View>
      <View style={styles.actions}>
        {last ? (
          <>
            <Button title={t('onboarding.getStarted')} variant="accent" full onPress={() => void finish('/auth/sign-up')} />
            <Button title={t('onboarding.browseAsGuest')} variant="ghost" full onPress={() => void finish('/(tabs)')} />
          </>
        ) : (
          <>
            <Button title={t('common.continue')} variant="accent" full onPress={() => setIndex(index + 1)} />
            <Button title={t('onboarding.browseAsGuest')} variant="ghost" full onPress={() => void finish('/(tabs)')} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { paddingHorizontal: spacing.lg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, gap: spacing.lg },
  text: { textAlign: 'center' },
  dots: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  actions: { padding: spacing.lg, gap: spacing.sm },
});
