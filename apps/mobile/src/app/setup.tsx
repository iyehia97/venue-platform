import { spacing } from '@venue/shared';
import { Screen, Text } from '@/components/ui';

/** Shown in development when Supabase env vars are missing. No fake data is shown instead. */
export default function Setup() {
  return (
    <Screen>
      <Text variant="title">Backend not configured</Text>
      <Text muted>
        Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in apps/mobile/.env (see .env.example), then restart Expo.
      </Text>
      <Text muted style={{ marginTop: spacing.md }}>
        For local development run `supabase start` and copy the URL and anon key from `supabase status`.
      </Text>
    </Screen>
  );
}
