import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Light tap feedback. Silently ignored where haptics are not available (web). */
export function tap() {
  if (Platform.OS === 'web') return;
  void Haptics.selectionAsync().catch(() => undefined);
}

export function success() {
  if (Platform.OS === 'web') return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
