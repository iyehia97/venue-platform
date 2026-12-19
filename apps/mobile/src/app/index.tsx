import AsyncStorage from '@react-native-async-storage/async-storage';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { isBackendConfigured } from '@/lib/config';

import { ONBOARDING_KEY } from '@/lib/keys';

/** Entry: setup screen (no backend) → onboarding (first launch) → tabs. */
export default function Index() {
  const [target, setTarget] = useState<string | null>(isBackendConfigured ? null : '/setup');
  useEffect(() => {
    if (!isBackendConfigured) return;
    AsyncStorage.getItem(ONBOARDING_KEY).then((done) => setTarget(done ? '/(tabs)' : '/onboarding'));
  }, []);
  if (!target) return null;
  return <Redirect href={target as '/setup'} />;
}
