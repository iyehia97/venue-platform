import type { Amenity, Branch, BranchImage, Category } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { addImage, createVenue, deleteImage, saveBranch, setAmenities } from './actions';

export default async function VenuesPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, memberships } = await requireManager();
  const mine = await getMyBranches({ manageOnly: true });
  const [{ data: list }, { data: cats }, { data: ams }] = await Promise.all([
    supabase.from('branches').select('*').in('id', mine.length ? mine.map((b) => b.id) : ['00000000-0000-0000-0000-000000000000']).order('name'),
    supabase.from('venue_categories').select('*').order('sort_order'),
    supabase.from('amenities').select('*').order('sort_order'),
  ]);
  const branches = (list ?? []) as Branch[];
  const b = branches.find((x) => x.id === sp.branch) ?? branches[0];
  const managed = memberships.filter((m) => m.role !== 'staff');

  const create = (
    <section className="card stack">
      <h2>Add a venue</h2>
      <form action={createVenue} className="row">
        <label>Company<select name="merchant_id">{managed.map((m) => <option key={m.merchant_id} value={m.merchant_id}>{m.merchants?.display_name}</option>)}</select></label>
        <label>Name<input name="name" required minLength={2} /></label>
        <label>Category<select name="category_id">{((cats ?? []) as Category[]).map((c) => <option key={c.id} value={c.id}>{c.name_en}</option>)}</select></label>
        <button className="btn secondary">Create as draft</button>
      </form>
    </section>
  );
  if (!b) return <div className="stack"><h1>Venues</h1>{create}</div>;

  const [{ data: imgs }, { data: selected }] = await Promise.all([
    supabase.from('branch_images').select('*').eq('branch_id', b.id).order('sort_order'),
    supabase.from('branch_amenities').select('amenity_id').eq('branch_id', b.id),
  ]);
  const chosen = new Set(((selected ?? []) as { amenity_id: string }[]).map((x) => x.amenity_id));

  return (
    <div className="stack">
      <h1>Venues</h1>
      <BranchPicker branches={branches} current={b.id} path="/merchant/venues" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      {b.status === 'suspended' ? <p className="notice">This venue is suspended by the platform. Contact support.</p> : null}

      <form action={saveBranch} className="card stack">
        <input type="hidden" name="id" value={b.id} />
        <h2>Details</h2>
        <div className="grid">
          <label>Name<input name="name" defaultValue={b.name} required /></label>
          <label>Name in Arabic (optional)<input name="name_ar" dir="rtl" lang="ar" defaultValue={b.name_ar ?? ''} /></label>
          <label>Visibility
            <select name="status" defaultValue={b.status} disabled={b.status === 'suspended'}>
              <option value="draft">Draft (hidden)</option><option value="published">Published</option>
            </select>
          </label>
          <label>Phone<input name="phone" defaultValue={b.phone ?? ''} /></label>
          <label>Email<input name="email" type="email" defaultValue={b.email ?? ''} /></label>
          <label>Website<input name="website" defaultValue={b.website ?? ''} /></label>
          <label>Instagram<input name="instagram" defaultValue={b.instagram ?? ''} /></label>
          <label>Price level (1–4)<input type="number" min={1} max={4} name="price_level" defaultValue={b.price_level ?? ''} /></label>
          <label>Avg. price per person ({b.currency_code})<input type="number" min={0} name="avg_price_per_person" defaultValue={b.avg_price_per_person ?? ''} /></label>
          <label>Minimum charge ({b.currency_code})<input type="number" min={0} name="minimum_charge" defaultValue={b.minimum_charge ?? ''} /></label>
          <label>Minimum age<input type="number" min={0} max={25} name="min_age" defaultValue={b.min_age ?? ''} /></label>
          <label>Dress code<input name="dress_code" defaultValue={b.dress_code ?? ''} /></label>
          <label>Dress code in Arabic (optional)<input name="dress_code_ar" dir="rtl" lang="ar" defaultValue={b.dress_code_ar ?? ''} /></label>
          <label>Cuisines (comma separated)<input name="cuisines" defaultValue={b.cuisines.join(', ')} /></label>
          <label>Cuisines in Arabic (optional, comma separated)<input name="cuisines_ar" dir="rtl" lang="ar" defaultValue={(b.cuisines_ar ?? []).join('، ')} /></label>
          <label>Latitude<input type="number" step="any" name="latitude" defaultValue={b.latitude ?? ''} /></label>
          <label>Longitude<input type="number" step="any" name="longitude" defaultValue={b.longitude ?? ''} /></label>
        </div>
        <label>Address<input name="address" defaultValue={b.address ?? ''} /></label>
        <label>Address in Arabic (optional)<input name="address_ar" dir="rtl" lang="ar" defaultValue={b.address_ar ?? ''} /></label>
        <label>Description<textarea name="description" rows={4} defaultValue={b.description ?? ''} /></label>
        <label>Description in Arabic (optional)<textarea name="description_ar" dir="rtl" lang="ar" rows={4} defaultValue={b.description_ar ?? ''} /></label>
        <div className="row">
          {b.cover_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.cover_image_url} alt="Current cover" style={{ width: 160, height: 90, objectFit: 'cover', borderRadius: 8 }} />
          ) : null}
          <label>Upload new cover (JPEG, PNG or WebP, up to 5 MB)<input type="file" name="cover_file" accept="image/jpeg,image/png,image/webp" /></label>
          <label style={{ flex: 1 }}>or cover image URL<input name="cover_image_url" defaultValue={b.cover_image_url ?? ''} /></label>
        </div>
        <div className="row">
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="has_indoor_seating" defaultChecked={b.has_indoor_seating} /> Indoor seating</label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="has_outdoor_seating" defaultChecked={b.has_outdoor_seating} /> Outdoor seating</label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_family_friendly" defaultChecked={b.is_family_friendly} /> Family friendly</label>
        </div>
        <div><button className="btn">Save details</button></div>
      </form>

      <form action={setAmenities} className="card stack">
        <input type="hidden" name="id" value={b.id} />
        <h2>Facilities</h2>
        <div className="row">
          {((ams ?? []) as Amenity[]).map((a) => (
            <label key={a.id} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="amenity" value={a.id} defaultChecked={chosen.has(a.id)} /> {a.name_en}</label>
          ))}
        </div>
        <div><button className="btn secondary">Save facilities</button></div>
      </form>

      <section className="card stack">
        <h2>Gallery</h2>
        <div className="grid">
          {((imgs ?? []) as BranchImage[]).map((i) => (
            <div key={i.id} className="stack">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url} alt={i.caption ?? ''} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8 }} />
              <form action={deleteImage}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="image_id" value={i.id} /><button className="btn danger">Remove</button></form>
            </div>
          ))}
        </div>
        <form action={addImage} className="row">
          <input type="hidden" name="id" value={b.id} />
          <label>Upload photo (JPEG, PNG or WebP, up to 5 MB)<input type="file" name="file" accept="image/jpeg,image/png,image/webp" /></label>
          <label>or image URL<input name="url" type="url" /></label>
          <label>Caption<input name="caption" /></label>
          <label>Order<input name="sort_order" type="number" defaultValue={0} /></label>
          <button className="btn secondary">Add image</button>
        </form>
      </section>
      {create}
    </div>
  );
}
