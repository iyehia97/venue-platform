import type {
  Amenity, AvailabilityException, Branch, BranchImage, Category, City, MenuCategory, MenuItem,
  ReservationPolicy, Review, Slot, VenueSummary, WorkingHours,
} from '@venue/shared';
import { supabase } from '@/lib/supabase';

export type VenueSort = 'recommended' | 'nearest' | 'rating' | 'popular' | 'price_asc' | 'price_desc';

export interface VenueSearchParams {
  query?: string;
  categorySlug?: string;
  cityId?: string;
  areaId?: string;
  cuisine?: string;
  minRating?: number;
  priceLevels?: number[];
  outdoor?: boolean;
  indoor?: boolean;
  familyFriendly?: boolean;
  amenitySlugs?: string[];
  lat?: number;
  lng?: number;
  maxDistanceKm?: number;
  date?: string;
  partySize?: number;
  sort?: VenueSort;
  limit?: number;
  offset?: number;
}

export async function searchVenues(p: VenueSearchParams = {}): Promise<VenueSummary[]> {
  const { data, error } = await supabase.rpc('search_venues', {
    p_query: p.query?.trim() || null,
    p_category_slug: p.categorySlug ?? null,
    p_city_id: p.cityId ?? null,
    p_area_id: p.areaId ?? null,
    p_cuisine: p.cuisine ?? null,
    p_min_rating: p.minRating ?? null,
    p_price_levels: p.priceLevels?.length ? p.priceLevels : null,
    p_outdoor: p.outdoor ?? null,
    p_indoor: p.indoor ?? null,
    p_family_friendly: p.familyFriendly ?? null,
    p_amenity_slugs: p.amenitySlugs?.length ? p.amenitySlugs : null,
    p_lat: p.lat ?? null,
    p_lng: p.lng ?? null,
    p_max_distance_km: p.maxDistanceKm ?? null,
    p_date: p.date ?? null,
    p_party_size: p.partySize ?? null,
    p_sort: p.sort ?? 'recommended',
    p_limit: p.limit ?? 20,
    p_offset: p.offset ?? 0,
  });
  if (error) throw error;
  return (data ?? []) as VenueSummary[];
}

export async function getCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('venue_categories').select('*').order('sort_order');
  if (error) throw error;
  return data as Category[];
}

export async function getAmenities(): Promise<Amenity[]> {
  const { data, error } = await supabase.from('amenities').select('*').order('sort_order');
  if (error) throw error;
  return data as Amenity[];
}

export async function getCities(): Promise<City[]> {
  const { data, error } = await supabase.from('cities').select('*').order('name_en');
  if (error) throw error;
  return data as City[];
}

export interface VenueDetails {
  branch: Branch & { venue_categories: Pick<Category, 'slug' | 'name_en' | 'name_ar'> | null };
  images: BranchImage[];
  hours: WorkingHours[];
  policy: ReservationPolicy | null;
  amenities: Amenity[];
  menu: (MenuCategory & { items: MenuItem[] })[];
  reviews: Review[];
  closedDates: AvailabilityException[];
}

export async function getVenueDetails(branchId: string): Promise<VenueDetails> {
  const [branch, images, hours, policy, amenities, cats, items, reviews, closed] = await Promise.all([
    supabase.from('branches').select('*, venue_categories(slug, name_en, name_ar)').eq('id', branchId).single(),
    supabase.from('branch_images').select('*').eq('branch_id', branchId).order('sort_order'),
    supabase.from('working_hours').select('*').eq('branch_id', branchId).order('day_of_week').order('opens_at'),
    supabase.from('reservation_policies').select('*').eq('branch_id', branchId).maybeSingle(),
    supabase.from('branch_amenities').select('amenities(*)').eq('branch_id', branchId),
    supabase.from('menu_categories').select('*').eq('branch_id', branchId).order('sort_order'),
    supabase.from('menu_items').select('*').eq('branch_id', branchId).order('sort_order'),
    supabase.from('reviews').select('*').eq('branch_id', branchId).eq('status', 'published').order('created_at', { ascending: false }).limit(20),
    supabase.from('availability_exceptions').select('*').eq('branch_id', branchId).eq('is_closed', true),
  ]);
  for (const r of [branch, images, hours, policy, amenities, cats, items, reviews, closed]) if (r.error) throw r.error;

  const menuItems = (items.data ?? []) as MenuItem[];
  return {
    branch: branch.data as VenueDetails['branch'],
    images: (images.data ?? []) as BranchImage[],
    hours: (hours.data ?? []) as WorkingHours[],
    policy: (policy.data as ReservationPolicy | null) ?? null,
    amenities: ((amenities.data ?? []) as unknown as { amenities: Amenity | null }[])
      .map((a) => a.amenities)
      .filter((a): a is Amenity => a !== null),
    menu: ((cats.data ?? []) as MenuCategory[])
      .map((c) => ({ ...c, items: menuItems.filter((i) => i.category_id === c.id) }))
      .filter((c) => c.items.length > 0),
    reviews: (reviews.data ?? []) as Review[],
    closedDates: (closed.data ?? []) as AvailabilityException[],
  };
}

export async function getAvailableSlots(branchId: string, date: string, partySize: number): Promise<Slot[]> {
  const { data, error } = await supabase.rpc('get_available_slots', {
    p_branch_id: branchId, p_date: date, p_party_size: partySize,
  });
  if (error) throw error;
  return (data ?? []) as Slot[];
}

export async function getVenuesByIds(ids: string[]): Promise<Branch[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from('branches').select('*').in('id', ids);
  if (error) throw error;
  const byId = new Map((data as Branch[]).map((b) => [b.id, b]));
  return ids.map((id) => byId.get(id)).filter((b): b is Branch => Boolean(b));
}
