import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';
import { config, isBackendConfigured } from './config';

// When the backend is not configured, the app shows a setup screen and never
// calls this client; placeholder values just keep the constructor happy.
export const supabase = createClient(
  isBackendConfigured ? config.supabaseUrl : 'http://localhost:54321',
  isBackendConfigured ? config.supabaseAnonKey : 'missing-anon-key',
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  },
);

// Refresh tokens only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
