import { addDays, formatDate, localized, spacing, todayInTimezone, type Amenity, type Category } from '@venue/shared';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { VenueSearchParams } from '@/api/venues';
import { Button, Chip, Text } from '@/components/ui';
import { useI18n } from '@/providers/I18nProvider';
import { useTheme } from '@/providers/ThemeProvider';

export type Filters = Pick<VenueSearchParams,
  'categorySlug' | 'priceLevels' | 'minRating' | 'outdoor' | 'indoor' | 'familyFriendly' | 'amenitySlugs' | 'date' | 'partySize' | 'maxDistanceKm'>;

interface Props {
  visible: boolean;
  value: Filters;
  onChange: (f: Filters) => void;
  onClose: () => void;
  categories: Category[];
  amenities: Amenity[];
  hasLocation: boolean;
}

const toggle = <T,>(list: T[] | undefined, item: T) => (list?.includes(item) ? list.filter((x) => x !== item) : [...(list ?? []), item]);

export function FilterSheet({ visible, value, onChange, onClose, categories, amenities, hasLocation }: Props) {
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const today = todayInTimezone('Africa/Cairo');
  const dates = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const set = (patch: Partial<Filters>) => onChange({ ...value, ...patch });

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="title">{t('explore.filters')}</Text>

          <Section title={t('explore.filterCategory')}>
            {categories.map((c) => (
              <Chip key={c.id} label={localized(c as unknown as Record<string, unknown>, 'name', locale)}
                selected={value.categorySlug === c.slug}
                onPress={() => set({ categorySlug: value.categorySlug === c.slug ? undefined : c.slug })} />
            ))}
          </Section>

          <Section title={t('explore.filterPrice')}>
            {[1, 2, 3, 4].map((p) => (
              <Chip key={p} label={'$'.repeat(p)} selected={value.priceLevels?.includes(p)} onPress={() => set({ priceLevels: toggle(value.priceLevels, p) })} />
            ))}
          </Section>

          <Section title={t('explore.filterRating')}>
            {[3, 4, 4.5].map((r) => (
              <Chip key={r} label={`${r}+ ★`} selected={value.minRating === r} onPress={() => set({ minRating: value.minRating === r ? undefined : r })} />
            ))}
          </Section>

          {hasLocation ? (
            <Section title={t('explore.filterDistance')}>
              {[2, 5, 10, 25].map((d) => (
                <Chip key={d} label={locale === 'ar' ? `${d} كم` : `${d} km`} selected={value.maxDistanceKm === d}
                  onPress={() => set({ maxDistanceKm: value.maxDistanceKm === d ? undefined : d })} />
              ))}
            </Section>
          ) : null}

          <Section title={t('venue.facilities')}>
            <Chip label={t('explore.filterOutdoor')} selected={value.outdoor === true} onPress={() => set({ outdoor: value.outdoor ? undefined : true })} />
            <Chip label={t('explore.filterIndoor')} selected={value.indoor === true} onPress={() => set({ indoor: value.indoor ? undefined : true })} />
            <Chip label={t('explore.filterFamily')} selected={value.familyFriendly === true} onPress={() => set({ familyFriendly: value.familyFriendly ? undefined : true })} />
            {amenities.map((a) => (
              <Chip key={a.id} label={localized(a as unknown as Record<string, unknown>, 'name', locale)}
                selected={value.amenitySlugs?.includes(a.slug)} onPress={() => set({ amenitySlugs: toggle(value.amenitySlugs, a.slug) })} />
            ))}
          </Section>

          <Section title={t('explore.filterAvailability')}>
            {dates.map((d) => (
              <Chip key={d} label={formatDate(d, locale)} selected={value.date === d} onPress={() => set({ date: value.date === d ? undefined : d })} />
            ))}
          </Section>
          {value.date ? (
            <Section title={t('booking.guests')}>
              {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                <Chip key={n} label={String(n)} selected={(value.partySize ?? 2) === n} onPress={() => set({ partySize: n })} />
              ))}
            </Section>
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Button title={t('explore.clearFilters')} variant="secondary" onPress={() => onChange({})} style={{ flex: 1 }} />
          <Button title={t('explore.applyFilters')} onPress={onClose} style={{ flex: 1 }} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="heading">{title}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.xl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderTopWidth: StyleSheet.hairlineWidth },
});
