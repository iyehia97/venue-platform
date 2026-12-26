import { localized, type Amenity, type Branch, type BranchImage, type Category } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { addImage, createVenue, deleteImage, saveBranch, setAmenities } from './actions';

export default async function VenuesPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase, memberships } = await requireManager();
  const { t, locale, errorText } = await getI18n();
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
      <h2>{t('venues.addVenue')}</h2>
      <form action={createVenue} className="row">
        <label>{t('common.company')}<select name="merchant_id">{managed.map((m) => <option key={m.merchant_id} value={m.merchant_id}>{m.merchants?.display_name}</option>)}</select></label>
        <label>{t('common.name')}<input name="name" required minLength={2} /></label>
        <label>{t('common.category')}<select name="category_id">{((cats ?? []) as Category[]).map((c) => <option key={c.id} value={c.id}>{localized({ ...c }, 'name', locale)}</option>)}</select></label>
        <button className="btn secondary">{t('venues.createDraft')}</button>
      </form>
    </section>
  );
  if (!b) return <div className="stack"><h1>{t('venues.title')}</h1>{create}</div>;

  const [{ data: imgs }, { data: selected }] = await Promise.all([
    supabase.from('branch_images').select('*').eq('branch_id', b.id).order('sort_order'),
    supabase.from('branch_amenities').select('amenity_id').eq('branch_id', b.id),
  ]);
  const chosen = new Set(((selected ?? []) as { amenity_id: string }[]).map((x) => x.amenity_id));

  return (
    <div className="stack">
      <h1>{t('venues.title')}</h1>
      <BranchPicker branches={branches} current={b.id} path="/merchant/venues" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      {b.status === 'suspended' ? <p className="notice">{t('venues.suspendedNotice')}</p> : null}

      <form action={saveBranch} className="card stack">
        <input type="hidden" name="id" value={b.id} />
        <h2>{t('venues.details')}</h2>
        <div className="grid">
          <label>{t('common.name')}<input name="name" defaultValue={b.name} required /></label>
          <label>{t('venues.nameAr')}<input name="name_ar" dir="rtl" lang="ar" defaultValue={b.name_ar ?? ''} /></label>
          <label>{t('venues.visibility')}
            <select name="status" defaultValue={b.status} disabled={b.status === 'suspended'}>
              <option value="draft">{t('venues.draftHidden')}</option><option value="published">{t('venueStatus.published')}</option>
            </select>
          </label>
          <label>{t('common.phone')}<input type="tel" name="phone" defaultValue={b.phone ?? ''} /></label>
          <label>{t('common.email')}<input name="email" type="email" defaultValue={b.email ?? ''} /></label>
          <label>{t('venues.website')}<input className="ltr" name="website" defaultValue={b.website ?? ''} /></label>
          <label>{t('venues.instagram')}<input className="ltr" name="instagram" defaultValue={b.instagram ?? ''} /></label>
          <label>{t('venues.priceLevel')}<input type="number" min={1} max={4} name="price_level" defaultValue={b.price_level ?? ''} /></label>
          <label>{t('venues.avgPrice', { currency: b.currency_code })}<input type="number" min={0} name="avg_price_per_person" defaultValue={b.avg_price_per_person ?? ''} /></label>
          <label>{t('venues.minimumCharge', { currency: b.currency_code })}<input type="number" min={0} name="minimum_charge" defaultValue={b.minimum_charge ?? ''} /></label>
          <label>{t('venues.minimumAge')}<input type="number" min={0} max={25} name="min_age" defaultValue={b.min_age ?? ''} /></label>
          <label>{t('venues.dressCode')}<input name="dress_code" defaultValue={b.dress_code ?? ''} /></label>
          <label>{t('venues.dressCodeAr')}<input name="dress_code_ar" dir="rtl" lang="ar" defaultValue={b.dress_code_ar ?? ''} /></label>
          <label>{t('venues.cuisines')}<input name="cuisines" defaultValue={b.cuisines.join(', ')} /></label>
          <label>{t('venues.cuisinesAr')}<input name="cuisines_ar" dir="rtl" lang="ar" defaultValue={(b.cuisines_ar ?? []).join('، ')} /></label>
          <label>{t('venues.latitude')}<input type="number" step="any" name="latitude" defaultValue={b.latitude ?? ''} /></label>
          <label>{t('venues.longitude')}<input type="number" step="any" name="longitude" defaultValue={b.longitude ?? ''} /></label>
        </div>
        <label>{t('venues.address')}<input name="address" defaultValue={b.address ?? ''} /></label>
        <label>{t('venues.addressAr')}<input name="address_ar" dir="rtl" lang="ar" defaultValue={b.address_ar ?? ''} /></label>
        <label>{t('common.description')}<textarea name="description" rows={4} defaultValue={b.description ?? ''} /></label>
        <label>{t('venues.descriptionAr')}<textarea name="description_ar" dir="rtl" lang="ar" rows={4} defaultValue={b.description_ar ?? ''} /></label>
        <div className="row">
          {b.cover_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.cover_image_url} alt={t('venues.currentCover')} style={{ width: 160, height: 90, objectFit: 'cover', borderRadius: 8 }} />
          ) : null}
          <label>{t('venues.uploadCover')}<input type="file" name="cover_file" accept="image/jpeg,image/png,image/webp" /></label>
          <label style={{ flex: 1 }}>{t('venues.coverUrl')}<input className="ltr" name="cover_image_url" defaultValue={b.cover_image_url ?? ''} /></label>
        </div>
        <div className="row">
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="has_indoor_seating" defaultChecked={b.has_indoor_seating} /> {t('venues.indoorSeating')}</label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="has_outdoor_seating" defaultChecked={b.has_outdoor_seating} /> {t('venues.outdoorSeating')}</label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_family_friendly" defaultChecked={b.is_family_friendly} /> {t('venues.familyFriendly')}</label>
        </div>
        <div><button className="btn">{t('venues.saveDetails')}</button></div>
      </form>

      <form action={setAmenities} className="card stack">
        <input type="hidden" name="id" value={b.id} />
        <h2>{t('venues.facilities')}</h2>
        <div className="row">
          {((ams ?? []) as Amenity[]).map((a) => (
            <label key={a.id} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="amenity" value={a.id} defaultChecked={chosen.has(a.id)} /> {localized({ ...a }, 'name', locale)}</label>
          ))}
        </div>
        <div><button className="btn secondary">{t('venues.saveFacilities')}</button></div>
      </form>

      <section className="card stack">
        <h2>{t('venues.gallery')}</h2>
        <div className="grid">
          {((imgs ?? []) as BranchImage[]).map((i) => (
            <div key={i.id} className="stack">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={i.url} alt={i.caption ?? ''} style={{ width: '100%', height: 120, objectFit: 'cover', borderRadius: 8 }} />
              <form action={deleteImage}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="image_id" value={i.id} /><button className="btn danger">{t('common.remove')}</button></form>
            </div>
          ))}
        </div>
        <form action={addImage} className="row">
          <input type="hidden" name="id" value={b.id} />
          <label>{t('venues.uploadPhoto')}<input type="file" name="file" accept="image/jpeg,image/png,image/webp" /></label>
          <label>{t('venues.imageUrl')}<input name="url" type="url" /></label>
          <label>{t('venues.caption')}<input name="caption" /></label>
          <label>{t('common.order')}<input name="sort_order" type="number" defaultValue={0} /></label>
          <button className="btn secondary">{t('venues.addImage')}</button>
        </form>
      </section>
      {create}
    </div>
  );
}
