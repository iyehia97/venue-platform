import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { I18nProvider, useI18n } from '@/providers/I18nProvider';
import { ThemeProvider, useTheme } from '@/providers/ThemeProvider';
import { fontFamilyFor, useAppFonts } from '@/theme/fonts';

void SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1 } },
});

function RootStack() {
  const { colors, dark } = useTheme();
  const { t, locale } = useI18n();
  const { loading } = useAuth();
  const fontsReady = useAppFonts();
  const ready = !loading && fontsReady;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerTintColor: colors.text,
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { color: colors.text, fontFamily: fontFamilyFor(locale, '700'), fontSize: 17 },
          contentStyle: { backgroundColor: colors.background },
          headerBackTitle: t('common.back'),
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="setup" options={{ headerShown: false }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="venue/[id]" options={{ headerShown: false }} />
        <Stack.Screen name="book/[branchId]" options={{ title: t('booking.title') }} />
        <Stack.Screen name="reservation/[id]" options={{ title: t('booking.reference') }} />
        <Stack.Screen name="notifications" options={{ title: t('notifications.title') }} />
        <Stack.Screen name="profile-edit" options={{ title: t('profile.personalInfo') }} />
        <Stack.Screen name="auth/sign-in" options={{ title: t('common.signIn'), presentation: 'modal' }} />
        <Stack.Screen name="auth/sign-up" options={{ title: t('auth.createAccount'), presentation: 'modal' }} />
        <Stack.Screen name="auth/forgot-password" options={{ title: t('auth.resetPassword'), presentation: 'modal' }} />
        <Stack.Screen name="auth/verify" options={{ title: t('auth.verifyTitle'), presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <I18nProvider>
            <ThemeProvider>
              <AuthProvider>
                <RootStack />
              </AuthProvider>
            </ThemeProvider>
          </I18nProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
