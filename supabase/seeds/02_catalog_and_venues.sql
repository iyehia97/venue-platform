-- =============================================================================
-- Catalog + sample venues (development / demo data).
-- All venue names are fictional. Sample reviews are flagged is_sample = true.
-- Images are royalty-free placeholder photos (Unsplash) for development only.
-- =============================================================================

-- Categories ------------------------------------------------------------------
insert into public.venue_categories (id, slug, name_en, name_ar, icon, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'restaurants', 'Restaurants', 'مطاعم',  'utensils', 1),
  ('c0000000-0000-4000-8000-000000000002', 'cafes',       'Cafes',       'كافيهات', 'coffee',   2),
  ('c0000000-0000-4000-8000-000000000003', 'lounges',     'Lounges',     'لاونج',   'sofa',     3),
  ('c0000000-0000-4000-8000-000000000004', 'bars',        'Bars',        'بارات',   'wine',     4),
  ('c0000000-0000-4000-8000-000000000005', 'nightclubs',  'Nightclubs',  'نايت كلوب', 'music',  5)
on conflict (id) do nothing;

-- Amenities -------------------------------------------------------------------
insert into public.amenities (id, slug, name_en, name_ar, icon, sort_order) values
  ('d0000000-0000-4000-8000-000000000001', 'wifi',          'Free Wi-Fi',       'واي فاي مجاني',  'wifi',        1),
  ('d0000000-0000-4000-8000-000000000002', 'parking',       'Parking',          'جراج',           'car',         2),
  ('d0000000-0000-4000-8000-000000000003', 'valet',         'Valet parking',    'فاليه',          'key',         3),
  ('d0000000-0000-4000-8000-000000000004', 'live-music',    'Live music',       'موسيقى لايف',    'music',       4),
  ('d0000000-0000-4000-8000-000000000005', 'shisha',        'Shisha',           'شيشة',           'cloud',       5),
  ('d0000000-0000-4000-8000-000000000006', 'wheelchair',    'Wheelchair access','مناسب للكراسي المتحركة', 'accessibility', 6),
  ('d0000000-0000-4000-8000-000000000007', 'river-view',    'River view',       'إطلالة على النيل', 'waves',     7),
  ('d0000000-0000-4000-8000-000000000008', 'kids-area',     'Kids area',        'منطقة أطفال',    'baby',        8),
  ('d0000000-0000-4000-8000-000000000009', 'private-rooms', 'Private rooms',    'غرف خاصة',       'door-closed', 9),
  ('d0000000-0000-4000-8000-000000000010', 'sports-screens','Sports screens',   'شاشات ماتشات',   'tv',          10)
on conflict (id) do nothing;

-- Geography -------------------------------------------------------------------
insert into public.cities (id, country_code, name_en, name_ar, timezone) values
  ('e0000000-0000-4000-8000-000000000001', 'EG', 'Cairo', 'القاهرة', 'Africa/Cairo'),
  ('e0000000-0000-4000-8000-000000000002', 'EG', 'Giza',  'الجيزة',  'Africa/Cairo')
on conflict (id) do nothing;

insert into public.areas (id, city_id, name_en, name_ar) values
  ('f0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000001', 'Zamalek',       'الزمالك'),
  ('f0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Maadi',         'المعادي'),
  ('f0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000001', 'New Cairo',     'القاهرة الجديدة'),
  ('f0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000001', 'Heliopolis',    'مصر الجديدة'),
  ('f0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000002', 'Sheikh Zayed',  'الشيخ زايد')
on conflict (id) do nothing;

-- Merchants -------------------------------------------------------------------
insert into public.merchants (id, legal_name, display_name, contact_email, contact_phone, status, approved_at, created_by) values
  ('b1000000-0000-4000-8000-000000000001', 'Nile Hospitality Group LLC', 'Nile Hospitality Group', 'ops@nilehospitality.example', '+20225550101', 'approved', now(), 'a0000000-0000-4000-8000-000000000002'),
  ('b1000000-0000-4000-8000-000000000002', 'Night Owl Entertainment SAE', 'Night Owl Entertainment', 'hello@nightowl.example', '+20225550202', 'approved', now(), 'a0000000-0000-4000-8000-000000000004'),
  ('b1000000-0000-4000-8000-000000000003', 'Desert Rose Cafes LLC', 'Desert Rose Cafes', 'apply@desertrose.example', '+20225550303', 'pending', null, 'a0000000-0000-4000-8000-000000000004')
on conflict (id) do nothing;

insert into public.merchant_users (id, merchant_id, user_id, role) values
  ('b2000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'owner'),
  ('b2000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000003', 'staff'),
  ('b2000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000004', 'owner'),
  ('b2000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000004', 'owner')
on conflict (id) do nothing;

-- Brands ----------------------------------------------------------------------
insert into public.venue_brands (id, merchant_id, name, description, category_id, cuisines, status) values
  ('b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'Nile Ember', 'Charcoal grill and modern Egyptian kitchen.', 'c0000000-0000-4000-8000-000000000001', '{Egyptian,Grill,Mediterranean}', 'published'),
  ('b3000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'Bloom Coffee House', 'Specialty coffee, brunch and fresh bakes.', 'c0000000-0000-4000-8000-000000000002', '{Coffee,Breakfast,Bakery}', 'published'),
  ('b3000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', 'Sayadeya Bay', 'Seafood market-style restaurant.', 'c0000000-0000-4000-8000-000000000001', '{Seafood,Egyptian}', 'published'),
  ('b3000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000002', 'Velvet Sky', 'Rooftop lounge with city views.', 'c0000000-0000-4000-8000-000000000003', '{International,Sushi}', 'published'),
  ('b3000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000002', 'Copper & Oak', 'Cocktail bar with small plates.', 'c0000000-0000-4000-8000-000000000004', '{Bar food,Tapas}', 'published'),
  ('b3000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000002', 'Pulse Rooftop', 'Open-air club nights with resident DJs.', 'c0000000-0000-4000-8000-000000000005', '{}', 'published')
on conflict (id) do nothing;

-- Branches --------------------------------------------------------------------
insert into public.branches (id, brand_id, merchant_id, category_id, name, slug, description, city_id, area_id, address,
  latitude, longitude, phone, email, instagram, price_level, avg_price_per_person, cuisines, cover_image_url,
  has_indoor_seating, has_outdoor_seating, is_family_friendly, dress_code, min_age, minimum_charge, status, is_featured,
  popularity_score) values
  ('b4000000-0000-4000-8000-000000000001', 'b3000000-0000-4000-8000-000000000001', 'b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Nile Ember - Zamalek', 'nile-ember-zamalek',
   'Slow-cooked meats over charcoal, mezze made daily and a terrace overlooking the Nile.',
   'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', '12 Abu El Feda St, Zamalek, Cairo',
   30.0626, 31.2197, '+20225550111', 'zamalek@nileember.example', 'nileember.eg', 3, 850, '{Egyptian,Grill,Mediterranean}',
   'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=1200',
   true, true, true, null, null, null, 'published', true, 140),
  ('b4000000-0000-4000-8000-000000000002', 'b3000000-0000-4000-8000-000000000002', 'b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002',
   'Bloom Coffee House - Maadi', 'bloom-coffee-maadi',
   'A bright neighborhood cafe with single-origin coffee, all-day breakfast and a quiet garden.',
   'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000002', 'Road 9, Maadi, Cairo',
   29.9602, 31.2569, '+20225550112', 'maadi@bloomcoffee.example', 'bloomcoffee.eg', 2, 320, '{Coffee,Breakfast,Bakery}',
   'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1200',
   true, true, true, null, null, null, 'published', false, 95),
  ('b4000000-0000-4000-8000-000000000003', 'b3000000-0000-4000-8000-000000000003', 'b1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001',
   'Sayadeya Bay - Heliopolis', 'sayadeya-bay-heliopolis',
   'Pick your catch from the ice counter and have it grilled, fried or baked in a clay pot.',
   'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000004', 'Al Merghany St, Heliopolis, Cairo',
   30.0911, 31.3225, '+20225550113', 'heliopolis@sayadeya.example', 'sayadeyabay', 3, 950, '{Seafood,Egyptian}',
   'https://images.unsplash.com/photo-1559339352-11d035aa65de?w=1200',
   true, false, true, null, null, null, 'published', false, 70),
  ('b4000000-0000-4000-8000-000000000004', 'b3000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003',
   'Velvet Sky Lounge - New Cairo', 'velvet-sky-new-cairo',
   'Rooftop lounge with sunset views, sushi bar and a relaxed late-night soundtrack.',
   'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000003', '90th Street, Fifth Settlement, New Cairo',
   30.0236, 31.4700, '+20225550221', 'newcairo@velvetsky.example', 'velvetsky.lounge', 4, 1400, '{International,Sushi}',
   'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=1200',
   true, true, false, 'Smart casual', 18, 1000, 'published', true, 120),
  ('b4000000-0000-4000-8000-000000000005', 'b3000000-0000-4000-8000-000000000005', 'b1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000004',
   'Copper & Oak - Zamalek', 'copper-oak-zamalek',
   'Seasonal cocktails, a long copper bar and sharing plates in a warm, low-lit room.',
   'e0000000-0000-4000-8000-000000000001', 'f0000000-0000-4000-8000-000000000001', '26th of July St, Zamalek, Cairo',
   30.0599, 31.2236, '+20225550222', 'bar@copperoak.example', 'copperandoak.cai', 3, 1100, '{Bar food,Tapas}',
   'https://images.unsplash.com/photo-1572116469696-31de0f17cc34?w=1200',
   true, false, false, 'Smart casual', 21, null, 'published', false, 60),
  ('b4000000-0000-4000-8000-000000000006', 'b3000000-0000-4000-8000-000000000006', 'b1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000005',
   'Pulse Rooftop - Sheikh Zayed', 'pulse-rooftop-zayed',
   'Open-air rooftop club with resident and guest DJs every Thursday to Saturday.',
   'e0000000-0000-4000-8000-000000000002', 'f0000000-0000-4000-8000-000000000005', 'Arkan Plaza, Sheikh Zayed, Giza',
   30.0193, 30.9873, '+20225550223', 'tables@pulserooftop.example', 'pulse.rooftop', 4, 2000, '{}',
   'https://images.unsplash.com/photo-1566737236500-c8ac43014a67?w=1200',
   false, true, false, 'Elegant, no sportswear', 21, 2500, 'published', true, 110)
on conflict (id) do nothing;

-- Staff assignment: Mona works at Nile Ember only
insert into public.merchant_user_branches (merchant_user_id, branch_id) values
  ('b2000000-0000-4000-8000-000000000002', 'b4000000-0000-4000-8000-000000000001')
on conflict do nothing;

-- Gallery
insert into public.branch_images (branch_id, url, caption, sort_order)
select b.id, img.url, img.caption, img.ord
from public.branches b
join (values
  ('nile-ember-zamalek',      'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200', 'Dining room', 1),
  ('nile-ember-zamalek',      'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=1200', 'Terrace', 2),
  ('bloom-coffee-maadi',      'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1200', 'Coffee bar', 1),
  ('bloom-coffee-maadi',      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200', 'Brunch', 2),
  ('sayadeya-bay-heliopolis', 'https://images.unsplash.com/photo-1615141982883-c7ad0e69fd62?w=1200', 'Fresh catch', 1),
  ('velvet-sky-new-cairo',    'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=1200', 'Signature drinks', 1),
  ('copper-oak-zamalek',      'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=1200', 'The bar', 1),
  ('pulse-rooftop-zayed',     'https://images.unsplash.com/photo-1571204829887-3b8d69e4094d?w=1200', 'Club night', 1)
) as img(slug, url, caption, ord) on img.slug = b.slug
where not exists (select 1 from public.branch_images bi where bi.branch_id = b.id);

-- Amenities per branch
insert into public.branch_amenities (branch_id, amenity_id)
select b.id, a.id
from (values
  ('nile-ember-zamalek', 'wifi'), ('nile-ember-zamalek', 'valet'), ('nile-ember-zamalek', 'river-view'),
  ('nile-ember-zamalek', 'wheelchair'), ('nile-ember-zamalek', 'private-rooms'),
  ('bloom-coffee-maadi', 'wifi'), ('bloom-coffee-maadi', 'parking'), ('bloom-coffee-maadi', 'kids-area'), ('bloom-coffee-maadi', 'wheelchair'),
  ('sayadeya-bay-heliopolis', 'parking'), ('sayadeya-bay-heliopolis', 'kids-area'), ('sayadeya-bay-heliopolis', 'wheelchair'),
  ('velvet-sky-new-cairo', 'valet'), ('velvet-sky-new-cairo', 'shisha'), ('velvet-sky-new-cairo', 'live-music'),
  ('copper-oak-zamalek', 'live-music'), ('copper-oak-zamalek', 'sports-screens'),
  ('pulse-rooftop-zayed', 'valet'), ('pulse-rooftop-zayed', 'live-music'), ('pulse-rooftop-zayed', 'private-rooms')
) as x(slug, amenity)
join public.branches b on b.slug = x.slug
join public.amenities a on a.slug = x.amenity
on conflict do nothing;

-- Working hours (closes_at <= opens_at means "past midnight")
insert into public.working_hours (branch_id, day_of_week, opens_at, closes_at)
select b.id, d, h.opens, h.closes
from (values
  ('nile-ember-zamalek',      '12:00'::time, '00:00'::time, '{0,1,2,3,4,5,6}'::int[]),
  ('bloom-coffee-maadi',      '08:00'::time, '23:00'::time, '{0,1,2,3,4,5,6}'::int[]),
  ('sayadeya-bay-heliopolis', '13:00'::time, '23:30'::time, '{0,1,2,3,4,5,6}'::int[]),
  ('velvet-sky-new-cairo',    '17:00'::time, '02:00'::time, '{0,1,2,3,4,5,6}'::int[]),
  ('copper-oak-zamalek',      '18:00'::time, '02:00'::time, '{0,2,3,4,5,6}'::int[]),
  ('pulse-rooftop-zayed',     '22:00'::time, '04:00'::time, '{4,5,6}'::int[])
) as h(slug, opens, closes, days)
join public.branches b on b.slug = h.slug
cross join lateral unnest(h.days) d
where not exists (select 1 from public.working_hours w where w.branch_id = b.id);

-- Reservation policies
insert into public.reservation_policies (branch_id, min_party_size, max_party_size, default_duration_minutes,
  min_advance_minutes, max_advance_days, cancellation_cutoff_minutes, modification_cutoff_minutes,
  reservation_policy_en, reservation_policy_ar, cancellation_policy_en, cancellation_policy_ar)
select b.id, p.minp, p.maxp, p.dur, p.adv, p.days, p.cancel, p.modify, p.pol_en, p.pol_ar, p.can_en, p.can_ar
from (values
  ('nile-ember-zamalek', 1, 12, 120, 60, 30, 120, 180,
   'Tables are held for 15 minutes after the reservation time.', 'الترابيزة محجوزة لمدة 15 دقيقة بعد ميعاد الحجز.',
   'Free cancellation up to 2 hours before your reservation.', 'الإلغاء مجاني حتى ساعتين قبل الحجز.'),
  ('bloom-coffee-maadi', 1, 8, 90, 30, 14, 60, 120,
   'Reservations are for indoor or garden seating, subject to availability.', 'الحجز للجلسات الداخلية أو الجنينة حسب المتاح.',
   'Free cancellation up to 1 hour before your reservation.', 'الإلغاء مجاني حتى ساعة قبل الحجز.'),
  ('sayadeya-bay-heliopolis', 2, 16, 120, 60, 30, 180, 240,
   'Large groups of 10+ may be asked to pre-select dishes.', 'المجموعات الكبيرة (10 أو أكتر) ممكن يتطلب منها اختيار الأطباق مسبقًا.',
   'Free cancellation up to 3 hours before your reservation.', 'الإلغاء مجاني حتى 3 ساعات قبل الحجز.'),
  ('velvet-sky-new-cairo', 2, 10, 150, 120, 21, 240, 240,
   'Minimum charge applies per person. Guests must be 18+.', 'فيه حد أدنى للطلبات للفرد. السن 18 سنة فأكثر.',
   'Free cancellation up to 4 hours before your reservation.', 'الإلغاء مجاني حتى 4 ساعات قبل الحجز.'),
  ('copper-oak-zamalek', 1, 8, 120, 60, 21, 120, 180,
   'Valid ID required. Guests must be 21+.', 'لازم بطاقة شخصية. السن 21 سنة فأكثر.',
   'Free cancellation up to 2 hours before your reservation.', 'الإلغاء مجاني حتى ساعتين قبل الحجز.'),
  ('pulse-rooftop-zayed', 2, 12, 240, 180, 14, 720, 720,
   'Minimum charge per person applies. Dress code enforced at the door. Guests must be 21+.',
   'فيه حد أدنى للطلبات للفرد. الالتزام بالـ dress code على الباب. السن 21 سنة فأكثر.',
   'Free cancellation up to 12 hours before your reservation.', 'الإلغاء مجاني حتى 12 ساعة قبل الحجز.')
) as p(slug, minp, maxp, dur, adv, days, cancel, modify, pol_en, pol_ar, can_en, can_ar)
join public.branches b on b.slug = p.slug
on conflict (branch_id) do nothing;

-- Availability rules (bookable windows within opening hours)
insert into public.availability_rules (branch_id, day_of_week, start_time, end_time, slot_interval_minutes, capacity_guests)
select b.id, d, a.st, a.en, a.step, a.cap
from (values
  ('nile-ember-zamalek',      '13:00'::time, '22:30'::time, 30, 40, '{0,1,2,3,4,5,6}'::int[]),
  ('bloom-coffee-maadi',      '08:30'::time, '21:00'::time, 30, 20, '{0,1,2,3,4,5,6}'::int[]),
  ('sayadeya-bay-heliopolis', '13:00'::time, '22:00'::time, 60, 50, '{0,1,2,3,4,5,6}'::int[]),
  ('velvet-sky-new-cairo',    '18:00'::time, '23:59'::time, 60, 30, '{0,1,2,3,4,5,6}'::int[]),
  ('copper-oak-zamalek',      '19:00'::time, '23:30'::time, 30, 16, '{0,2,3,4,5,6}'::int[]),
  ('pulse-rooftop-zayed',     '22:00'::time, '23:59'::time, 60, 60, '{4,5,6}'::int[])
) as a(slug, st, en, step, cap, days)
join public.branches b on b.slug = a.slug
cross join lateral unnest(a.days) d
where not exists (select 1 from public.availability_rules r where r.branch_id = b.id);

-- Menus -----------------------------------------------------------------------
insert into public.menu_categories (id, branch_id, name, sort_order)
select x.id::uuid, b.id, x.name, x.ord
from (values
  ('b5000000-0000-4000-8000-000000000001', 'nile-ember-zamalek', 'Mezze', 1),
  ('b5000000-0000-4000-8000-000000000002', 'nile-ember-zamalek', 'From the Grill', 2),
  ('b5000000-0000-4000-8000-000000000003', 'nile-ember-zamalek', 'Desserts', 3),
  ('b5000000-0000-4000-8000-000000000004', 'bloom-coffee-maadi', 'Coffee', 1),
  ('b5000000-0000-4000-8000-000000000005', 'bloom-coffee-maadi', 'Breakfast', 2),
  ('b5000000-0000-4000-8000-000000000006', 'sayadeya-bay-heliopolis', 'Starters', 1),
  ('b5000000-0000-4000-8000-000000000007', 'sayadeya-bay-heliopolis', 'Seafood by weight', 2),
  ('b5000000-0000-4000-8000-000000000008', 'velvet-sky-new-cairo', 'Sushi', 1),
  ('b5000000-0000-4000-8000-000000000009', 'velvet-sky-new-cairo', 'Mocktails', 2),
  ('b5000000-0000-4000-8000-000000000010', 'copper-oak-zamalek', 'Small Plates', 1),
  ('b5000000-0000-4000-8000-000000000011', 'copper-oak-zamalek', 'Signature Drinks', 2),
  ('b5000000-0000-4000-8000-000000000012', 'pulse-rooftop-zayed', 'Table Packages', 1)
) as x(id, slug, name, ord)
join public.branches b on b.slug = x.slug
on conflict (id) do nothing;

insert into public.menu_items (category_id, branch_id, name, description, price, sort_order)
select c.id, c.branch_id, i.name, i.descr, i.price, i.ord
from (values
  ('b5000000-0000-4000-8000-000000000001', 'Baba ghanoush', 'Smoked eggplant, tahini, pomegranate', 145, 1),
  ('b5000000-0000-4000-8000-000000000001', 'Warm hummus', 'Chickpeas, olive oil, spiced lamb', 165, 2),
  ('b5000000-0000-4000-8000-000000000002', 'Mixed grill platter', 'Kofta, shish tawook, lamb chops', 690, 1),
  ('b5000000-0000-4000-8000-000000000002', 'Ribeye 300g', 'Charcoal grilled, herb butter', 980, 2),
  ('b5000000-0000-4000-8000-000000000003', 'Om Ali', 'Baked pastry, milk, nuts', 140, 1),
  ('b5000000-0000-4000-8000-000000000004', 'Flat white', 'Double ristretto, steamed milk', 95, 1),
  ('b5000000-0000-4000-8000-000000000004', 'V60 pour-over', 'Rotating single origin', 120, 2),
  ('b5000000-0000-4000-8000-000000000005', 'Shakshuka', 'Eggs, tomato, peppers, sourdough', 185, 1),
  ('b5000000-0000-4000-8000-000000000005', 'Avocado toast', 'Feta, chili, poached egg', 210, 2),
  ('b5000000-0000-4000-8000-000000000006', 'Shrimp soup', 'Tomato broth, herbs', 160, 1),
  ('b5000000-0000-4000-8000-000000000007', 'Sea bass (per kg)', 'Grilled, fried or baked', 850, 1),
  ('b5000000-0000-4000-8000-000000000007', 'Jumbo shrimp (per kg)', 'Garlic butter or spicy', 1200, 2),
  ('b5000000-0000-4000-8000-000000000008', 'Salmon nigiri (4 pcs)', null, 380, 1),
  ('b5000000-0000-4000-8000-000000000008', 'Dragon roll', 'Shrimp tempura, avocado, eel sauce', 450, 2),
  ('b5000000-0000-4000-8000-000000000009', 'Passion fruit fizz', 'Passion fruit, lime, soda', 180, 1),
  ('b5000000-0000-4000-8000-000000000010', 'Truffle fries', 'Parmesan, truffle oil', 190, 1),
  ('b5000000-0000-4000-8000-000000000010', 'Beef sliders', 'Three mini burgers, pickles', 320, 2),
  ('b5000000-0000-4000-8000-000000000011', 'Smoked old fashioned', 'House signature', 420, 1),
  ('b5000000-0000-4000-8000-000000000012', 'Standard table', 'Up to 4 guests, minimum spend applies', 10000, 1),
  ('b5000000-0000-4000-8000-000000000012', 'VIP table', 'Up to 8 guests, near the DJ booth', 25000, 2)
) as i(cat, name, descr, price, ord)
join public.menu_categories c on c.id = i.cat::uuid
where not exists (select 1 from public.menu_items mi where mi.category_id = c.id and mi.name = i.name);

-- Sample reviews (clearly flagged; not linked to real reservations)
insert into public.reviews (branch_id, author_name, rating, comment, is_sample)
select b.id, r.author, r.rating, r.comment, true
from (values
  ('nile-ember-zamalek', 'Sample reviewer', 5, '[Sample] Great grill and lovely terrace view.'),
  ('nile-ember-zamalek', 'Sample reviewer', 4, '[Sample] Food was excellent, service a bit slow at peak time.'),
  ('bloom-coffee-maadi', 'Sample reviewer', 5, '[Sample] Best flat white in Maadi.'),
  ('sayadeya-bay-heliopolis', 'Sample reviewer', 4, '[Sample] Very fresh fish, good for families.'),
  ('velvet-sky-new-cairo', 'Sample reviewer', 4, '[Sample] Beautiful sunset view.'),
  ('copper-oak-zamalek', 'Sample reviewer', 5, '[Sample] Creative drinks and friendly bartenders.'),
  ('pulse-rooftop-zayed', 'Sample reviewer', 4, '[Sample] Great music, arrive early.')
) as r(slug, author, rating, comment)
join public.branches b on b.slug = r.slug
where not exists (select 1 from public.reviews rv where rv.branch_id = b.id and rv.is_sample);
