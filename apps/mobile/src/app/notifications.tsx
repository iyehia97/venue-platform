import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type AppNotification } from '@venue/shared';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';
import { listNotifications, markRead } from '@/api/notifications';
import { SignInPrompt } from '@/components/SignInPrompt';
import { Button, EmptyState, ErrorState, Screen, Skeleton, Text } from '@/components/ui';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';

export default function Notifications() {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const { user } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['notifications', user?.id], queryFn: listNotifications, enabled: Boolean(user) });
  const read = useMutation({
    mutationFn: markRead,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  if (!user) return <Screen><SignInPrompt /></Screen>;
  if (q.isError) return <Screen><ErrorState error={q.error} onRetry={() => void q.refetch()} /></Screen>;
  if (q.isLoading) return <Screen edges={[]}><Skeleton height={72} radius={radius.lg} /><Skeleton height={72} radius={radius.lg} /></Screen>;

  const unread = (q.data ?? []).filter((n) => !n.read_at).map((n) => n.id);
  const open = (n: AppNotification) => {
    if (!n.read_at) read.mutate([n.id]);
    if (n.data.reservation_id) router.push(`/reservation/${n.data.reservation_id}`);
  };

  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      data={q.data}
      keyExtractor={(n) => n.id}
      contentContainerStyle={{ padding: 20, gap: 10 }}
      refreshing={q.isRefetching}
      onRefresh={() => void q.refetch()}
      ListHeaderComponent={unread.length ? <Button title={t('notifications.markAllRead')} variant="ghost" onPress={() => read.mutate(unread)} /> : undefined}
      ListEmptyComponent={<EmptyState icon="notifications-outline" title={t('notifications.empty')} />}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" onPress={() => open(item)}
          style={{ flexDirection: 'row', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1, borderColor: item.read_at ? colors.border : 'transparent',
            backgroundColor: item.read_at ? colors.card : colors.accentSoft }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: item.read_at ? colors.fill : colors.accent }}>
            <Ionicons name="notifications" size={18} color={item.read_at ? colors.textMuted : colors.onAccent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <Text style={{ fontWeight: item.read_at ? '500' : '700', flex: 1 }}>{locale === 'ar' ? item.title_ar : item.title_en}</Text>
              <Text variant="caption" muted style={{ fontSize: 12 }}>{new Date(item.created_at).toLocaleDateString(locale === 'ar' ? 'ar-EG' : 'en-GB')}</Text>
            </View>
            <Text variant="caption" muted>{locale === 'ar' ? item.body_ar : item.body_en}</Text>
          </View>
        </Pressable>
      )}
    />
  );
}
