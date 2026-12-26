import { localizedText, type VenueSummary } from '@venue/shared';
import { useI18n } from '@/providers/I18nProvider';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

const CAIRO = { latitude: 30.0444, longitude: 31.2357, latitudeDelta: 0.5, longitudeDelta: 0.5 };

export function VenueMap({ venues }: { venues: VenueSummary[] }) {
  const { locale } = useI18n();
  const withCoords = venues.filter((v) => v.latitude != null && v.longitude != null);
  return (
    <MapView style={StyleSheet.absoluteFill} initialRegion={CAIRO} showsUserLocation>
      {withCoords.map((v) => (
        <Marker
          key={v.id}
          coordinate={{ latitude: v.latitude!, longitude: v.longitude! }}
          title={localizedText(v, 'name', locale)}
          description={v.category_name_en}
          pinColor="#D63E1F"
          onCalloutPress={() => router.push(`/venue/${v.id}`)}
        />
      ))}
    </MapView>
  );
}
