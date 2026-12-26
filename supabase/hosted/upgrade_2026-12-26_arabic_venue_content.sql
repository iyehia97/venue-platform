-- Upgrade for an EXISTING development project created from dev_setup.sql before 2026-12-26.
-- Paste into the Supabase SQL Editor and run once. Safe to re-run.
begin;
-- =============================================================================
-- Optional Arabic versions of merchant venue content (decision B16).
-- The apps show the Arabic value when the UI is Arabic and it is set, and fall
-- back to the original (single-language) value otherwise.
-- =============================================================================

alter table public.venue_brands
  add column if not exists name_ar text check (name_ar is null or char_length(name_ar) between 2 and 120);

alter table public.branches
  add column if not exists name_ar        text check (name_ar is null or char_length(name_ar) between 2 and 160),
  add column if not exists description_ar text check (description_ar is null or char_length(description_ar) <= 4000),
  add column if not exists address_ar     text check (address_ar is null or char_length(address_ar) <= 300),
  add column if not exists dress_code_ar  text check (dress_code_ar is null or char_length(dress_code_ar) <= 120),
  add column if not exists cuisines_ar    text[] not null default '{}';

-- search_venues gains the Arabic columns (and searches them). The return type
-- changes, so the function is dropped and recreated, then re-granted.
drop function if exists public.search_venues(text, text, uuid, uuid, text, numeric, int[], boolean, boolean, boolean, text[], double precision, double precision, double precision, date, int, text, int, int);

create or replace function public.search_venues(
  p_query text default null,
  p_category_slug text default null,
  p_city_id uuid default null,
  p_area_id uuid default null,
  p_cuisine text default null,
  p_min_rating numeric default null,
  p_price_levels int[] default null,
  p_outdoor boolean default null,
  p_indoor boolean default null,
  p_family_friendly boolean default null,
  p_amenity_slugs text[] default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_max_distance_km double precision default null,
  p_date date default null,
  p_party_size int default null,
  p_sort text default 'recommended',
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid, slug text, name text, name_ar text, brand_name text, brand_name_ar text, category_slug text, category_name_en text, category_name_ar text,
  city_name_en text, city_name_ar text, area_name_en text, area_name_ar text, address text, address_ar text,
  latitude double precision, longitude double precision, cover_image_url text, price_level smallint,
  avg_price_per_person numeric, currency_code char(3), rating_avg numeric, rating_count int,
  cuisines text[], cuisines_ar text[], is_featured boolean, has_outdoor_seating boolean, is_family_friendly boolean,
  distance_km double precision, popularity_score int
)
language sql stable security definer set search_path = ''
as $$
  with base as (
    select b.*, vb.name as brand_name, vb.name_ar as brand_name_ar, c.slug as category_slug, c.name_en as category_name_en, c.name_ar as category_name_ar,
           ci.name_en as city_name_en, ci.name_ar as city_name_ar, a.name_en as area_name_en, a.name_ar as area_name_ar,
           case when p_lat is not null and p_lng is not null and b.latitude is not null then
             6371 * 2 * asin(sqrt(power(sin(radians(b.latitude - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians(b.latitude)) * power(sin(radians(b.longitude - p_lng) / 2), 2)))
           end as distance_km
    from public.branches b
    join public.venue_brands vb on vb.id = b.brand_id and vb.status = 'published'
    join public.merchants m on m.id = b.merchant_id and m.status = 'approved'
    join public.venue_categories c on c.id = b.category_id
    left join public.cities ci on ci.id = b.city_id
    left join public.areas a on a.id = b.area_id
    where b.status = 'published'
      and (p_query is null or b.name ilike '%' || p_query || '%' or vb.name ilike '%' || p_query || '%'
           or b.name_ar ilike '%' || p_query || '%' or vb.name_ar ilike '%' || p_query || '%'
           or b.description ilike '%' || p_query || '%' or b.description_ar ilike '%' || p_query || '%'
           or exists (select 1 from unnest(b.cuisines || b.cuisines_ar) cu where cu ilike '%' || p_query || '%'))
      and (p_category_slug is null or c.slug = p_category_slug)
      and (p_city_id is null or b.city_id = p_city_id)
      and (p_area_id is null or b.area_id = p_area_id)
      and (p_cuisine is null or exists (select 1 from unnest(b.cuisines || b.cuisines_ar) cu where lower(cu) = lower(p_cuisine)))
      and (p_min_rating is null or b.rating_avg >= p_min_rating)
      and (p_price_levels is null or b.price_level = any (p_price_levels))
      and (p_outdoor is null or b.has_outdoor_seating = p_outdoor)
      and (p_indoor is null or b.has_indoor_seating = p_indoor)
      and (p_family_friendly is null or b.is_family_friendly = p_family_friendly)
      and (p_amenity_slugs is null or (
            select count(distinct am.slug) from public.branch_amenities ba join public.amenities am on am.id = ba.amenity_id
            where ba.branch_id = b.id and am.slug = any (p_amenity_slugs)) = cardinality(p_amenity_slugs))
  )
  select base.id, base.slug, base.name, base.name_ar, base.brand_name, base.brand_name_ar, base.category_slug, base.category_name_en, base.category_name_ar,
         base.city_name_en, base.city_name_ar, base.area_name_en, base.area_name_ar, base.address, base.address_ar,
         base.latitude, base.longitude, base.cover_image_url, base.price_level, base.avg_price_per_person, base.currency_code,
         base.rating_avg, base.rating_count, base.cuisines, base.cuisines_ar,
         (base.is_featured and (base.featured_until is null or base.featured_until > now())),
         base.has_outdoor_seating, base.is_family_friendly, base.distance_km, base.popularity_score
  from base
  where (p_max_distance_km is null or base.distance_km is null or base.distance_km <= p_max_distance_km)
    and (p_date is null or exists (
          select 1 from public.get_available_slots(base.id, p_date, coalesce(p_party_size, 2)) s where s.is_available))
  order by
    case when p_sort = 'nearest' then base.distance_km end asc nulls last,
    case when p_sort = 'rating' then base.rating_avg end desc,
    case when p_sort = 'popular' then base.popularity_score end desc,
    case when p_sort = 'price_asc' then coalesce(base.avg_price_per_person, base.price_level * 1000) end asc nulls last,
    case when p_sort = 'price_desc' then coalesce(base.avg_price_per_person, base.price_level * 1000) end desc nulls last,
    base.is_featured desc, base.rating_avg desc, base.name
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

revoke execute on function public.search_venues(text, text, uuid, uuid, text, numeric, int[], boolean, boolean, boolean, text[], double precision, double precision, double precision, date, int, text, int, int) from public;
grant execute on function public.search_venues(text, text, uuid, uuid, text, numeric, int[], boolean, boolean, boolean, text[], double precision, double precision, double precision, date, int, text, int, int) to anon, authenticated;

-- Sample data (development only)
-- Arabic versions of the sample venue content (SAMPLE DATA, see 02_catalog_and_venues.sql).
update public.venue_brands set name_ar = v.name_ar from (values
  ('b3000000-0000-4000-8000-000000000001'::uuid, 'نايل إمبر'),
  ('b3000000-0000-4000-8000-000000000002'::uuid, 'بلوم كوفي هاوس'),
  ('b3000000-0000-4000-8000-000000000003'::uuid, 'صيادية باي'),
  ('b3000000-0000-4000-8000-000000000004'::uuid, 'فيلفت سكاي'),
  ('b3000000-0000-4000-8000-000000000005'::uuid, 'كوبر آند أوك'),
  ('b3000000-0000-4000-8000-000000000006'::uuid, 'بالس روف توب')
) as v(id, name_ar) where public.venue_brands.id = v.id;

update public.branches b set
  name_ar = v.name_ar, description_ar = v.description_ar, address_ar = v.address_ar,
  cuisines_ar = v.cuisines_ar, dress_code_ar = v.dress_code_ar
from (values
  ('b4000000-0000-4000-8000-000000000001'::uuid, 'نايل إمبر - الزمالك',
   'لحوم مطبوخة على الفحم على مهلها، مزّة بتتعمل كل يوم، وتراس بيطل على النيل.',
   '12 شارع أبو الفدا، الزمالك، القاهرة', '{مصري,مشويات,متوسطي}'::text[], null),
  ('b4000000-0000-4000-8000-000000000002'::uuid, 'بلوم كوفي هاوس - المعادي',
   'كافيه منوّر في قلب الحي، قهوة مختصة، فطار طول اليوم، وجنينة هادية.',
   'شارع 9، المعادي، القاهرة', '{قهوة,فطار,مخبوزات}'::text[], null),
  ('b4000000-0000-4000-8000-000000000003'::uuid, 'صيادية باي - مصر الجديدة',
   'اختار سمكك من على التلج واطلبه مشوي أو مقلي أو في طاجن فخار.',
   'شارع الميرغني، مصر الجديدة، القاهرة', '{مأكولات بحرية,مصري}'::text[], null),
  ('b4000000-0000-4000-8000-000000000004'::uuid, 'فيلفت سكاي لاونج - القاهرة الجديدة',
   'لاونج على الروف بيطل على الغروب، سوشي بار، وموسيقى هادية لآخر الليل.',
   'شارع التسعين، التجمع الخامس، القاهرة الجديدة', '{عالمي,سوشي}'::text[], 'كاجوال شيك'),
  ('b4000000-0000-4000-8000-000000000005'::uuid, 'كوبر آند أوك - الزمالك',
   'كوكتيلات موسمية، بار نحاس طويل، وأطباق للمشاركة في مكان دافي وإضاءته هادية.',
   'شارع 26 يوليو، الزمالك، القاهرة', '{أكل بار,تاباس}'::text[], 'كاجوال شيك'),
  ('b4000000-0000-4000-8000-000000000006'::uuid, 'بالس روف توب - الشيخ زايد',
   'نايت كلوب مفتوح على الروف مع دي جيهات مقيمين وضيوف من الخميس للسبت.',
   'أركان بلازا، الشيخ زايد، الجيزة', '{}'::text[], 'شيك، ممنوع الملابس الرياضية')
) as v(id, name_ar, description_ar, address_ar, cuisines_ar, dress_code_ar)
where b.id = v.id;
commit;
