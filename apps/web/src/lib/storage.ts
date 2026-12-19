import 'server-only';
import type { createClient } from './supabase/server';

type Client = Awaited<ReturnType<typeof createClient>>;

export const VENUE_MEDIA_BUCKET = 'venue-media';
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Returns the uploaded file from a form, or null when the field was left empty. */
export function fileFrom(f: FormData, key: string): File | null {
  const v = f.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

/**
 * Upload a venue image as the signed-in user. Storage RLS (venue_media_write) checks that the
 * user manages the branch in the path, so this never needs a privileged key.
 * Path: <merchant_id>/<branch_id>/<random>.<ext>
 */
export async function uploadVenueImage(s: Client, branchId: string, file: File): Promise<{ url: string } | { error: { message: string } }> {
  const ext = EXT[file.type];
  if (!ext) return { error: { message: 'invalid_image_type' } };
  if (file.size > MAX_IMAGE_BYTES) return { error: { message: 'image_too_large' } };
  const { data: branch, error } = await s.from('branches').select('merchant_id').eq('id', branchId).single();
  if (error || !branch) return { error: { message: 'forbidden' } };
  const path = `${branch.merchant_id}/${branchId}/${crypto.randomUUID()}.${ext}`;
  const up = await s.storage.from(VENUE_MEDIA_BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (up.error) return { error: { message: up.error.message.includes('row-level security') ? 'forbidden' : 'upload_failed' } };
  return { url: s.storage.from(VENUE_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl };
}

/** Best-effort removal of an object we uploaded; ignores external URLs. */
export async function removeVenueImage(s: Client, url: string | null | undefined) {
  const marker = `/storage/v1/object/public/${VENUE_MEDIA_BUCKET}/`;
  const i = url?.indexOf(marker) ?? -1;
  if (!url || i < 0) return;
  await s.storage.from(VENUE_MEDIA_BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))]);
}
