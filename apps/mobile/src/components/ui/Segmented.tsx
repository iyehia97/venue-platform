import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { tap } from '@/lib/haptics';
import { useTheme } from '@/providers/ThemeProvider';
import { radius } from '@/theme';
import { Text } from './Text';

/** Pill segmented control. Scrolls horizontally when it has many options. */
export function Segmented<K extends string>({
  options, value, onChange, scroll,
}: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void; scroll?: boolean }) {
  const { colors } = useTheme();
  const items = options.map((o) => {
    const active = o.key === value;
    return (
      <Pressable
        key={o.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        onPress={() => { tap(); onChange(o.key); }}
        style={[styles.item, scroll ? styles.scrollItem : styles.grow, active && [styles.active, { backgroundColor: colors.card }]]}
      >
        <Text variant="caption" numberOfLines={1} style={{ fontWeight: active ? '700' : '600', color: active ? colors.text : colors.textMuted }}>
          {o.label}
        </Text>
      </Pressable>
    );
  });
  const track = [styles.track, { backgroundColor: colors.fill }];
  if (scroll) {
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[track, { flexGrow: 0 }]} style={{ flexGrow: 0 }}>
        {items}
      </ScrollView>
    );
  }
  return <View accessibilityRole="tablist" style={track}>{items}</View>;
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, borderRadius: radius.pill, gap: 2 },
  item: { paddingHorizontal: 6, minHeight: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
  scrollItem: { paddingHorizontal: 16 },
  active: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
});
