'use server';
import { bool, mutate, num, optStr, str } from '@/lib/actions';
import { fileFrom, removeVenueImage, uploadVenueImage } from '@/lib/storage';

export async function saveBranch(f: FormData) {
  const id = str(f, 'id');
  const status = str(f, 'status');
  const cover = fileFrom(f, 'cover_file');
  await mutate(`/merchant/venues?branch=${id}`, async (s) => {
    let coverUrl = optStr(f, 'cover_image_url');
    if (cover) {
      const up = await uploadVenueImage(s, id, cover);
      if ('error' in up) return up;
      coverUrl = up.url;
    }
    return s.from('branches').update({
    cover_image_url: coverUrl,
    name: str(f, 'name'), description: optStr(f, 'description'), address: optStr(f, 'address'),
    // Optional Arabic versions shown to customers using the app in Arabic.
    name_ar: optStr(f, 'name_ar'), description_ar: optStr(f, 'description_ar'), address_ar: optStr(f, 'address_ar'),
    dress_code_ar: optStr(f, 'dress_code_ar'),
    cuisines_ar: str(f, 'cuisines_ar').split(/[,،]/).map((c) => c.trim()).filter(Boolean),
    latitude: num(f, 'latitude'), longitude: num(f, 'longitude'), phone: optStr(f, 'phone'), email: optStr(f, 'email'),
    website: optStr(f, 'website'), instagram: optStr(f, 'instagram'), price_level: num(f, 'price_level'),
    avg_price_per_person: num(f, 'avg_price_per_person'),
    cuisines: str(f, 'cuisines').split(/[,،]/).map((c) => c.trim()).filter(Boolean),
    has_indoor_seating: bool(f, 'has_indoor_seating'), has_outdoor_seating: bool(f, 'has_outdoor_seating'),
    is_family_friendly: bool(f, 'is_family_friendly'), dress_code: optStr(f, 'dress_code'), min_age: num(f, 'min_age'),
    minimum_charge: num(f, 'minimum_charge'),
    ...(status === 'draft' || status === 'published' ? { status } : {}),
  }).eq('id', id).select('id');
  });
}

export async function setAmenities(f: FormData) {
  const id = str(f, 'id');
  const ids = f.getAll('amenity').map(String);
  await mutate(`/merchant/venues?branch=${id}`, async (s) => {
    const del = await s.from('branch_amenities').delete().eq('branch_id', id);
    if (del.error || ids.length === 0) return del;
    return s.from('branch_amenities').insert(ids.map((a) => ({ branch_id: id, amenity_id: a })));
  });
}

export async function addImage(f: FormData) {
  const id = str(f, 'id');
  const file = fileFrom(f, 'file');
  await mutate(`/merchant/venues?branch=${id}`, async (s) => {
    let url = str(f, 'url');
    if (file) {
      const up = await uploadVenueImage(s, id, file);
      if ('error' in up) return up;
      url = up.url;
    }
    if (!url) return { error: { message: 'upload_failed' } };
    return s.from('branch_images').insert({ branch_id: id, url, caption: optStr(f, 'caption'), sort_order: num(f, 'sort_order') ?? 0 });
  });
}

export async function deleteImage(f: FormData) {
  await mutate(`/merchant/venues?branch=${str(f, 'id')}`, async (s) => {
    const del = await s.from('branch_images').delete().eq('id', str(f, 'image_id')).select('id, url');
    if (!del.error && del.data?.[0]) await removeVenueImage(s, del.data[0].url);
    return del;
  });
}

export async function createVenue(f: FormData) {
  const merchantId = str(f, 'merchant_id');
  const name = str(f, 'name');
  // Arabic names have no Latin characters to build a slug from.
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'venue'}-${Math.random().toString(36).slice(2, 6)}`;
  await mutate('/merchant/venues', async (s) => {
    const brand = await s.from('venue_brands').insert({ merchant_id: merchantId, name, category_id: str(f, 'category_id'), status: 'published' }).select('id').single();
    if (brand.error) return brand;
    const branch = await s.from('branches').insert({
      brand_id: brand.data.id, merchant_id: merchantId, category_id: str(f, 'category_id'), name, slug, status: 'draft',
    }).select('id').single();
    if (branch.error) return branch;
    return s.from('reservation_policies').insert({ branch_id: branch.data.id });
  });
}
