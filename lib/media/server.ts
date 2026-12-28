import { mediaFailure } from './errors';
import { z } from 'zod';
import sharp from 'sharp';
import { v7 } from 'uuid';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { checkRateLimit, createRateLimitResponse } from '@/lib/rate-limit';
import { invalidateRouteHandlerImmediate, cacheTags } from '@/lib/cache/tags';

type Context = {
  admin: ReturnType<typeof createSupabaseAdminClient>;
  weddingId: string | null;
  prefix: string;
  client: Awaited<ReturnType<typeof createSupabaseServerClient>>;
};
export function fail(message: string, status = 400): never {
  throw Response.json({ message }, { status });
}
async function authenticate(request: Request) {
  const origin = request.headers.get('origin');
  if (origin && new URL(origin).host !== request.headers.get('host'))
    fail('Forbidden', 403);
  const client = await createSupabaseServerClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) fail('Sign in first', 401);
  await enforceLimit(user.id, request);
  return { client, user };
}
async function enforceLimit(id: string, request: Request) {
  const limit = await checkRateLimit('mediaUploadPerUser', id);
  if (!limit.success) throw createRateLimitResponse(limit);
  if (Number(request.headers.get('content-length')) > 5242880 + 8192)
    fail('File too large', 413);
}
async function parseBody(request: Request) {
  if (request.headers.get('content-type')?.startsWith('multipart/form-data'))
    return Object.fromEntries(await request.formData());
  return request.json();
}
function errorResponse(error: unknown) {
  if (error instanceof Response) return error;
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return Response.json({ message: 'Invalid upload' }, { status: 400 });
  return Response.json({ message: 'Media unavailable' }, { status: 503 });
}
const scopeSchema = z.union([
  z.object({ weddingId: z.uuid(), studioDesignId: z.never().optional() }),
  z.object({ studioDesignId: z.uuid(), weddingId: z.never().optional() }),
]);
async function authorizeMedia(
  { client, user }: Awaited<ReturnType<typeof authenticate>>,
  input: unknown,
) {
  const { weddingId, studioDesignId } = scopeSchema.parse(input);
  if (studioDesignId) {
    if (user.app_metadata.is_saas_admin !== true) fail('Forbidden', 403);
    const { data } = await client
      .from('designs')
      .select('id')
      .eq('kind', 'studio')
      .eq('id', studioDesignId)
      .maybeSingle()
      .throwOnError();
    if (!data) fail('Forbidden', 403);
    return { weddingId: null, prefix: 'studio/' + data.id, tags: [] };
  }
  if (!weddingId) fail('Forbidden', 403);
  const { data, error } = await client
    .from('weddings')
    .select('slug,wedding_collaborators!inner(user_id)')
    .eq('id', weddingId)
    .eq('wedding_collaborators.user_id', user.id)
    .maybeSingle();
  if (error) throw mediaFailure('weddings', error);
  if (!data) fail('Forbidden', 403);
  return {
    weddingId,
    prefix: weddingId,
    tags: [cacheTags.wedding(weddingId), cacheTags.weddingSlug(data.slug)],
  };
}

export function mutation<T>(
  schema: z.ZodType<T>,
  handle: (context: Context, body: T) => Promise<unknown>,
) {
  return async (request: Request) => {
    try {
      const auth = await authenticate(request);
      const input = await parseBody(request);
      const { tags, ...scope } = await authorizeMedia(auth, input);
      const result = await handle(
        { admin: createSupabaseAdminClient(), ...scope, client: auth.client },
        schema.parse(input),
      );
      if (tags.length) invalidateRouteHandlerImmediate(tags);
      return Response.json(result);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function reserve(
  { admin, weddingId, prefix }: Context,
  category: string,
  mime: string,
  size: number,
) {
  const bucket =
    category === 'ai_reference' ? 'design-references' : 'wedding-media';
  const path =
    prefix +
    '/' +
    (bucket === 'design-references' ? '' : category + '/') +
    v7() +
    '.' +
    mime.slice(6).split('+')[0];
  if (!weddingId) {
    if (category !== 'ai_reference') fail('Studio accepts only references');
    const { data } = await admin
      .from('media_assets')
      .insert({
        bucket_id: bucket,
        storage_path: path,
        category,
        mime_type: mime,
        size_bytes: size,
      })
      .select('id')
      .single()
      .throwOnError();
    return { asset_id: data.id, path, bucket };
  }
  const { data, error } = await admin
    .rpc('reserve_media_upload', {
      p_wedding_id: weddingId,
      p_bucket_id: bucket,
      p_storage_path: path,
      p_category: category,
      p_mime_type: mime,
      p_size_bytes: size,
    })
    .single();
  if (error) throw mediaFailure('reserve_media_upload', error);
  return { ...data, path, bucket };
}

export const assetSchema = z.object({ assetId: z.uuid() });
export async function asset(
  { client, weddingId, prefix }: Context,
  id: string,
  status: string,
) {
  const query = client
    .from('media_assets')
    .select('*')
    .eq('id', id)
    .eq('status', status);
  const { data, error } = await (
    weddingId
      ? query.eq('wedding_id', weddingId)
      : query
          .is('wedding_id', null)
          .eq('category', 'ai_reference')
          .eq('bucket_id', 'design-references')
          .like('storage_path', prefix + '/%')
  ).maybeSingle();
  if (error) throw mediaFailure('media_assets', error);
  if (!data) fail('Missing asset', 404);
  return data;
}

export async function validateRaster(bytes: Buffer, mime: string) {
  const expected = mime.slice(6);
  const image = sharp(bytes, { limitInputPixels: 50000000 });
  const format = await image
    .metadata()
    .then((m) => m.format)
    .catch(() => null);
  if (format !== expected) fail('Invalid image');
  // A matching header alone does not guarantee decodable pixels.
  await image
    .resize(1, 1)
    .raw()
    .toBuffer()
    .catch(() => fail('Invalid image'));
}

type Destination = { asset_id: string; path: string; bucket: string };
export async function persist(
  context: Context,
  { asset_id, path, bucket }: Destination,
  bytes: Buffer,
  mime: string,
) {
  const { admin } = context;
  const storage = admin.storage.from(bucket);
  const result = await storage.upload(path, bytes, {
    contentType: mime,
    cacheControl: bucket === 'design-references' ? '0' : '31536000',
  });
  if (result.error) throw result.error;
  if (!context.weddingId) {
    const cutoff = new Date(Date.now() - 900000).toISOString();
    const { data } = await admin
      .from('media_assets')
      .update({ status: 'ready', size_bytes: bytes.length })
      .eq('id', asset_id)
      .eq('status', 'pending')
      .gte('created_at', cutoff)
      .select('id')
      .maybeSingle()
      .throwOnError();
    if (!data) fail('Invalid or expired reservation');
    return { id: data.id, url: await signedReference(context, data.id) };
  }
  const { data, error } = await admin
    .rpc('confirm_media_upload', {
      p_asset_id: asset_id,
      p_actual_size_bytes: bytes.length,
      p_actual_mime_type: mime,
    })
    .single();
  // The transaction may have committed before its reply was lost. Only
  // the sweep may remove unconfirmed bytes once the reservation expires.
  if (error) throw mediaFailure('confirm_media_upload', error);
  return {
    ...data,
    id: asset_id,
    url:
      bucket === 'design-references'
        ? await signedReference(context, asset_id)
        : storage.getPublicUrl(path).data.publicUrl,
  };
}

export function stage({ admin, prefix }: Context, id: string) {
  return {
    storage: admin.storage.from('design-references'),
    path: prefix + '/pending/' + id,
  };
}

async function signedReference(context: Context, id: string) {
  const row = await asset(context, id, 'ready');
  if (row.bucket_id !== 'design-references') fail('Not private');
  const { data, error } = await context.admin.storage
    .from(row.bucket_id)
    .createSignedUrl(row.storage_path, 300);
  if (error) throw error;
  return data.signedUrl;
}

// The committed expired row makes failed removals visible to the scheduled sweep.
export async function removeExpiredObject(
  { admin }: Context,
  row: Awaited<ReturnType<typeof asset>>,
) {
  await admin.storage
    .from(row.bucket_id)
    .throwOnError()
    .remove([row.storage_path]);
  await admin
    .from('media_assets')
    .delete()
    .eq('id', row.id)
    .eq('status', 'expired')
    .throwOnError();
}
