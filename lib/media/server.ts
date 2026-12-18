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
  weddingId: string;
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
  return client;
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
export function mutation<T>(
  schema: z.ZodType<T>,
  handle: (context: Context, body: T) => Promise<unknown>,
) {
  return async (request: Request) => {
    try {
      const client = await authenticate(request);
      const input = await parseBody(request);
      const { weddingId } = z.object({ weddingId: z.uuid() }).parse(input);
      // weddings_select_authenticated admits wedding members and SaaS admins only.
      const { data, error } = await client
        .from('weddings')
        .select('slug')
        .eq('id', weddingId)
        .maybeSingle();
      if (error) throw mediaFailure('weddings', error);
      if (!data) fail('Forbidden', 403);
      const result = await handle(
        { admin: createSupabaseAdminClient(), weddingId, client },
        schema.parse(input),
      );
      invalidateRouteHandlerImmediate([
        cacheTags.wedding(weddingId),
        cacheTags.weddingSlug(data.slug),
      ]);
      return Response.json(result);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function reserve(
  { admin, weddingId }: Context,
  category: string,
  mime: string,
  size: number,
) {
  const bucket =
    category === 'ai_reference' ? 'design-references' : 'wedding-media';
  const path =
    weddingId +
    '/' +
    (bucket === 'design-references' ? '' : category + '/') +
    v7() +
    '.' +
    mime.slice(6).split('+')[0];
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
  { client, weddingId }: Context,
  id: string,
  status: string,
) {
  const { data, error } = await client
    .from('media_assets')
    .select('*')
    .eq('id', id)
    .eq('wedding_id', weddingId)
    .eq('status', status)
    .maybeSingle();
  if (error) throw mediaFailure('media_assets', error);
  if (!data) fail('Missing asset', 404);
  return data;
}

export async function validateRaster(bytes: Buffer, mime: string) {
  const expected = mime.slice(6);
  const format = await sharp(bytes, { limitInputPixels: 50000000 })
    .metadata()
    .then((m) => m.format)
    .catch(() => null);
  if (format !== expected) fail('Invalid image');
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
    cacheControl: '31536000',
  });
  if (result.error) throw result.error;
  const { data, error } = await admin
    .rpc('confirm_media_upload', {
      p_asset_id: asset_id,
      p_actual_size_bytes: bytes.length,
      p_actual_mime_type: mime,
    })
    .single();
  if (error) {
    await storage.remove([path]);
    throw mediaFailure('confirm_media_upload', error);
  }
  return {
    ...data,
    id: asset_id,
    url:
      bucket === 'design-references'
        ? await signedReference(context, asset_id)
        : storage.getPublicUrl(path).data.publicUrl,
  };
}

export function stage({ admin, weddingId }: Context, id: string) {
  return {
    storage: admin.storage.from('design-references'),
    path: weddingId + '/pending/' + id,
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

// Storage and Postgres don't share a transaction. Keep the bounded original
// until commit and only restore if the asset still exists on rollback.
export async function removeObject(
  context: Context,
  row: Awaited<ReturnType<typeof asset>>,
) {
  const storage = context.admin.storage.from(row.bucket_id);
  const original = await storage.download(row.storage_path);
  if (original.error) fail('Unable to read media', 503);
  const { error } = await storage.remove([row.storage_path]);
  if (error) fail('Unable to delete media', 503);
  return async () => {
    await asset(context, row.id, 'ready');
    await storage.throwOnError().upload(row.storage_path, original.data, {
      contentType: row.mime_type,
      cacheControl: '31536000',
    });
  };
}
