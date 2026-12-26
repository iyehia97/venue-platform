/**
 * Hand-written row types for the main entities. Once a Supabase project is
 * connected, generate the full types with `supabase gen types typescript` and
 * replace this file.
 */
import type { ReservationStatus } from '../reservation/status';

export type UUID = string;
export type SeatingPreference = 'no_preference' | 'indoor' | 'outdoor';
export type PublishStatus = 'draft' | 'published' | 'suspended';
export type MerchantStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type MerchantRole = 'owner' | 'manager' | 'staff';

export interface Category { id: UUID; slug: string; name_en: string; name_ar: string; icon: string | null; sort_order: number }
export interface Amenity { id: UUID; slug: string; name_en: string; name_ar: string; icon: string | null }
export interface City { id: UUID; country_code: string; name_en: string; name_ar: string; timezone: string }
export interface Area { id: UUID; city_id: UUID; name_en: string; name_ar: string }

/** Row returned by the search_venues RPC. */
export interface VenueSummary {
  id: UUID;
  slug: string;
  name: string;
  brand_name: string;
  name_ar?: string | null;
  brand_name_ar?: string | null;
  address_ar?: string | null;
  cuisines_ar?: string[];
  category_slug: string;
  category_name_en: string;
  category_name_ar: string;
  city_name_en: string | null;
  city_name_ar: string | null;
  area_name_en: string | null;
  area_name_ar: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  cover_image_url: string | null;
  price_level: number | null;
  avg_price_per_person: number | null;
  currency_code: string;
  rating_avg: number;
  rating_count: number;
  cuisines: string[];
  is_featured: boolean;
  has_outdoor_seating: boolean;
  is_family_friendly: boolean;
  distance_km: number | null;
  popularity_score: number;
}

export interface Branch {
  id: UUID;
  brand_id: UUID;
  merchant_id: UUID;
  category_id: UUID;
  name: string;
  slug: string;
  description: string | null;
  city_id: UUID | null;
  area_id: UUID | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  instagram: string | null;
  timezone: string;
  currency_code: string;
  price_level: number | null;
  avg_price_per_person: number | null;
  cuisines: string[];
  cover_image_url: string | null;
  has_indoor_seating: boolean;
  has_outdoor_seating: boolean;
  is_family_friendly: boolean;
  dress_code: string | null;
  /** Optional Arabic versions (migration 20261226000001); absent on older databases. */
  name_ar?: string | null;
  description_ar?: string | null;
  address_ar?: string | null;
  dress_code_ar?: string | null;
  cuisines_ar?: string[];
  min_age: number | null;
  minimum_charge: number | null;
  status: PublishStatus;
  is_featured: boolean;
  rating_avg: number;
  rating_count: number;
}

export interface BranchImage { id: UUID; branch_id: UUID; url: string; caption: string | null; sort_order: number }
export interface WorkingHours { id: UUID; branch_id: UUID; day_of_week: number; opens_at: string; closes_at: string }

export interface ReservationPolicy {
  branch_id: UUID;
  accepts_reservations: boolean;
  min_party_size: number;
  max_party_size: number;
  default_duration_minutes: number;
  min_advance_minutes: number;
  max_advance_days: number;
  cancellation_cutoff_minutes: number;
  allow_customer_modification: boolean;
  modification_cutoff_minutes: number;
  pending_expiry_minutes: number;
  no_show_grace_minutes: number;
  reservation_policy_en: string | null;
  reservation_policy_ar: string | null;
  cancellation_policy_en: string | null;
  cancellation_policy_ar: string | null;
}

export interface AvailabilityRule {
  id: UUID; branch_id: UUID; day_of_week: number; start_time: string; end_time: string;
  slot_interval_minutes: number; capacity_guests: number; is_active: boolean;
}

export interface AvailabilityException {
  id: UUID; branch_id: UUID; exception_date: string; is_closed: boolean; start_time: string | null;
  end_time: string | null; slot_interval_minutes: number | null; capacity_guests: number | null; reason: string | null;
}

export interface MenuCategory { id: UUID; branch_id: UUID; name: string; description: string | null; sort_order: number; is_active: boolean }
export interface MenuItem {
  id: UUID; category_id: UUID; branch_id: UUID; name: string; description: string | null; price: number | null;
  image_url: string | null; tags: string[]; sort_order: number; is_active: boolean;
}

export interface Slot { slot_time: string; starts_at: string; remaining_capacity: number; is_available: boolean }

export interface Reservation {
  id: UUID;
  reference: string;
  branch_id: UUID;
  merchant_id: UUID;
  customer_id: UUID;
  reservation_date: string;
  reservation_time: string;
  starts_at: string;
  ends_at: string;
  party_size: number;
  seating_preference: SeatingPreference;
  special_requests: string | null;
  contact_name: string;
  contact_phone: string;
  contact_email: string | null;
  status: ReservationStatus;
  status_reason: string | null;
  status_changed_at: string;
  created_at: string;
}

export interface ReservationStatusHistory {
  id: number; reservation_id: UUID; from_status: ReservationStatus | null; to_status: ReservationStatus;
  changed_by: UUID | null; actor_role: 'customer' | 'merchant' | 'admin' | 'system'; reason: string | null; created_at: string;
}

export interface ModificationRequest {
  id: UUID; reservation_id: UUID; new_date: string | null; new_time: string | null; new_party_size: number | null;
  new_special_requests: string | null; status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  decision_reason: string | null; created_at: string;
}

export interface Review {
  id: UUID; reservation_id: UUID | null; branch_id: UUID; author_name: string; rating: number;
  comment: string | null; status: 'published' | 'hidden' | 'removed'; is_sample: boolean; created_at: string;
}

export interface AppNotification {
  id: UUID; user_id: UUID; type: string; title_en: string; title_ar: string; body_en: string | null;
  body_ar: string | null; data: { reservation_id?: UUID; deep_link?: string; reference?: string }; read_at: string | null; created_at: string;
}

export interface Profile {
  id: UUID; full_name: string | null; phone: string | null; avatar_url: string | null; locale: 'en' | 'ar';
  country_code: string | null; notification_prefs: Record<string, boolean>; status: 'active' | 'suspended';
}

export interface Merchant {
  id: UUID; legal_name: string; display_name: string; contact_email: string | null; contact_phone: string | null;
  country_code: string; status: MerchantStatus; status_reason: string | null; created_at: string;
}
