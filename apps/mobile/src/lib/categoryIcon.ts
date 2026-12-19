import type { Ionicons } from '@expo/vector-icons';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Icon for a venue category slug (falls back to a generic sparkle). */
export function categoryIcon(slug: string | null | undefined): IconName {
  switch (slug) {
    case 'restaurants': return 'restaurant';
    case 'cafes': return 'cafe';
    case 'lounges': return 'wine';
    case 'bars': return 'beer';
    case 'nightclubs': return 'musical-notes';
    default: return 'sparkles';
  }
}
