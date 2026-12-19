/** Public runtime configuration. Only public values (URL + anon key) belong here. */
export const config = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export const isBackendConfigured = Boolean(config.supabaseUrl && config.supabaseAnonKey);
