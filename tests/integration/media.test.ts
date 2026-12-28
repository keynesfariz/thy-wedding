import { execFileSync, spawn } from 'node:child_process';
import { NextRequest } from 'next/server';
import { once } from 'node:events';
import { afterAll, beforeAll, it, expect, vi } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const cookies = vi.hoisted(() =>
  vi.fn<() => Promise<NextRequest['cookies']>>(),
);
vi.mock('next/headers', () => ({ cookies }));

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});
const admin = createSupabaseAdminClient();
const weddingId = crypto.randomUUID();
const base = 'http://127.0.0.1:3827/api/media/';
let cookie = '';
const users: string[] = [];
async function session(role?: 'owner' | 'editor' | 'admin') {
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: crypto.randomUUID() + '@example.com',
  });
  if (error) throw error;
  users.push(data.user.id);
  if (role === 'admin') {
    const result = await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: { is_saas_admin: true },
    });
    if (result.error) throw result.error;
  } else if (role)
    await admin
      .from('wedding_collaborators')
      .insert({ wedding_id: weddingId, user_id: data.user.id, role })
      .throwOnError();
  let header = '';
  const client = await createSupabaseServerClient({
    getAll: () => [],
    setAll: (items) => {
      header = items.map((i) => i.name + '=' + i.value).join('; ');
    },
  });
  const result = await client.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'email',
  });
  if (result.error) throw result.error;
  return header;
}
beforeAll(async () => {
  await admin
    .from('weddings')
    .insert({ id: weddingId, slug: 'test-' + weddingId })
    .throwOnError();
  cookie = await session('owner');
  const server = spawn(
    'node',
    ['node_modules/next/dist/bin/next', 'dev', '-H', '127.0.0.1', '-p', '3827'],
    {
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {
        ...process.env,
        MEDIA_SWEEP_SECRET: 'test-secret',
        NODE_ENV: 'development',
      },
    },
  );
  try {
    await once(server.stdout, 'data');
    await vi.waitFor(
      async () => {
        await fetch(base + 'logo');
      },
      { timeout: 30000 },
    );
  } catch (error) {
    server.kill();
    throw error;
  }
  return () => {
    server.kill();
  };
}, 45000);
afterAll(async () => {
  await admin.from('weddings').delete().eq('id', weddingId);
  for (const id of users) await admin.auth.admin.deleteUser(id);
});
it('serializes concurrent reservations across both buckets and lazily frees stale pending bytes', async () => {
  const reserve = (i: number) =>
    admin.rpc('reserve_media_upload', {
      p_wedding_id: weddingId,
      p_bucket_id: i % 2 ? 'wedding-media' : 'design-references',
      p_category: i % 2 ? 'hero' : 'ai_reference',
      p_size_bytes: 5242880,
      p_mime_type: 'image/png',
      p_storage_path: weddingId + '/' + i,
    });
  const results = await Promise.all(
    Array.from({ length: 12 }, (_, i) => reserve(i)),
  );
  expect(results.filter((r) => !r.error)).toHaveLength(10);
  expect(
    results.filter((r) => r.error?.message === 'Storage full'),
  ).toHaveLength(2);
  const full = await post(
    'reserve',
    { category: 'gallery', mimeType: 'image/png', sizeBytes: 1 },
    await session('editor'),
  );
  expect(full.status).toBe(409);
  expect(await full.json()).toEqual({ message: 'Storage limit reached' });
  await admin
    .from('media_assets')
    .update({ created_at: new Date(Date.now() - 960000).toISOString() })
    .eq('wedding_id', weddingId)
    .throwOnError();
  expect((await reserve(12)).data?.[0].used_bytes).toBe(5242880);
  await admin
    .from('media_assets')
    .delete()
    .eq('wedding_id', weddingId)
    .throwOnError();
});
function post(route: string, body: FormData | object, auth = cookie) {
  return fetch(base + route, {
    method: 'POST',
    headers: { cookie: auth },
    body:
      body instanceof FormData ? body : JSON.stringify({ weddingId, ...body }),
  });
}
it('protects, sanitizes, persists and deletes wedding logos', async () => {
  const form = new FormData();
  form.set('weddingId', weddingId);
  function svg(xml: string) {
    form.set('file', new Blob([xml], { type: 'image/svg+xml' }), 'logo.svg');
  }
  svg('<svg><script/></svg>');
  expect((await post('logo', form, '')).status).toBe(401);
  expect((await post('logo', form, await session())).status).toBe(403);
  expect((await post('logo', form)).status).toBe(400);
  svg(' '.repeat(512001));
  expect((await post('logo', form)).status).toBe(413);
  svg('<svg><path d="M0 0h9v9Z"/></svg>');
  const response = await post('logo', form);
  expect(response.status).toBe(200);
  const { id, url } = await response.json();
  expect(
    (
      await admin
        .from('weddings')
        .select('logo_media_id')
        .eq('id', weddingId)
        .single()
    ).data?.logo_media_id,
  ).toBeNull();
  const file = await fetch(url);
  expect(file.headers.get('cache-control')).toContain('31536000');
  expect(await file.text()).toContain('M0 0h9v9Z');
  await admin
    .from('weddings')
    .update({ logo_media_id: id })
    .eq('id', weddingId)
    .throwOnError();
  svg('<svg><circle cx="5" cy="5" r="4"/></svg>');
  const replacement = await post('logo', form);
  expect(replacement.status).toBe(200);
  const { id: secondId } = await replacement.json();
  expect(
    (
      await admin
        .from('weddings')
        .select('logo_media_id')
        .eq('id', weddingId)
        .single()
    ).data?.logo_media_id,
  ).toBe(id);
  expect(
    (
      await admin
        .from('media_assets')
        .select('status')
        .eq('id', secondId)
        .single()
    ).data?.status,
  ).toBe('ready');
  expect((await post('delete', { assetId: secondId })).status).toBe(200);
  expect(await (await post('delete', { assetId: id })).json()).toMatchObject({
    used_bytes: 0,
  });
  expect((await fetch(url)).ok).toBe(false);
});
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVQImWNQMnYBAAEUAJqWLdUCAAAAAElFTkSuQmCC',
  'base64',
);
async function stage(category: string, mimeType = 'image/png', auth = cookie) {
  const response = await post(
    'reserve',
    { category, mimeType, sizeBytes: 1 },
    auth,
  );
  expect(response.status).toBe(200);
  const { asset_id, signedUrl, path } = await response.json();
  const upload = await fetch(signedUrl, {
    method: 'PUT',
    headers: { 'content-type': 'image/png' },
    body: png,
  });
  expect(upload.ok).toBe(true);
  return { assetId: asset_id, path };
}
it.each(['gallery', 'ai_reference'])(
  'verifies %s uploads and restricts private reads',
  async (category) => {
    const payload = await stage(category);
    expect((await post('confirm', payload, await session())).status).toBe(403);
    const response = await post('confirm', payload);
    expect(response.status).toBe(200);
    const asset = await response.json();
    expect(asset.size_bytes).toBe(png.length);
    expect(asset.url).toContain(
      category === 'gallery'
        ? '/public/wedding-media/'
        : '/sign/design-references/',
    );
    expect((await fetch(asset.url)).ok).toBe(true);
    expect((await post('confirm', payload)).ok).toBe(false);
    expect((await post('delete', payload)).ok).toBe(true);
  },
);
it('rejects unexpected object types and reclaims the reservation', async () => {
  const payload = await stage('hero', 'image/jpeg');
  expect((await post('confirm', payload)).status).toBe(400);
  expect(
    (
      await admin
        .from('media_assets')
        .select('status')
        .eq('id', payload.assetId)
        .single()
    ).data?.status,
  ).toBe('expired');
});
it('releases missing uploads and rejects private reads by nonmembers', async () => {
  const response = await post('reserve', {
    category: 'ai_reference',
    sizeBytes: 42,
    mimeType: 'image/png',
  });
  const { asset_id } = await response.json();
  expect((await post('confirm', { assetId: asset_id })).status).toBe(400);
  expect(
    (
      await admin
        .from('media_assets')
        .select('status')
        .eq('id', asset_id)
        .single()
    ).data?.status,
  ).toBe('expired');
});
it('limits media mutations with Retry-After', async () => {
  const outsider = await session();
  for (let i = 0; i < 30; i++)
    expect((await post('reserve', {}, outsider)).status).toBe(403);
  const result = await post('reserve', {}, outsider);
  expect(result.status).toBe(429);
  expect(Number(result.headers.get('retry-after'))).toBeGreaterThan(0);
});
it('keeps the original if deletion rolls back and scrubs content on retry', async () => {
  const payload = await stage('gallery');
  const { url } = await (await post('confirm', payload)).json();
  const wedding = () => admin.from('weddings');
  await wedding()
    .update({
      gallery_items: [{ media_id: payload.assetId }],
      gifts_config: { photo_media_ids: 1 },
    })
    .eq('id', weddingId)
    .throwOnError();
  try {
    expect((await post('delete', payload)).status).toBe(503);
    expect((await fetch(url)).ok).toBe(true);
  } finally {
    await wedding()
      .update({ gifts_config: { qris_media_id: payload.assetId } })
      .eq('id', weddingId)
      .throwOnError();
    expect(
      (
        await post('delete', {
          ...payload,
          confirmedUses: ['gallery:1', 'qris'],
        })
      ).status,
    ).toBe(200);
  }
  const { data } = await wedding()
    .select('gallery_items,gifts_config')
    .eq('id', weddingId)
    .single();
  expect(data).toEqual({ gallery_items: [], gifts_config: {} });
});
it('only one concurrent confirmation can publish the staged file', async () => {
  const payload = await stage('hero');
  const results = await Promise.all([
    post('confirm', payload),
    post('confirm', payload),
  ]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expect((await post('delete', payload)).status).toBe(200);
});

const sweep = () =>
  fetch(base + 'sweep', {
    method: 'POST',
    headers: { authorization: 'Bearer test-secret' },
  });
it('sweeps an abandoned PUT without any subsequent wedding activity', async () => {
  const { assetId } = await stage('gallery');
  const bucket = admin.storage.from('design-references');
  const path = weddingId + '/pending/' + assetId;
  expect((await bucket.info(path)).data).toBeTruthy();
  await admin
    .from('media_assets')
    .update({ created_at: new Date(Date.now() - 960000).toISOString() })
    .eq('id', assetId)
    .throwOnError();
  expect((await post('sweep', {})).status).toBe(401);
  expect((await sweep()).ok).toBe(true);
  expect((await bucket.info(path)).data).toBeFalsy();
  expect(
    (
      await admin
        .from('media_assets')
        .select('status')
        .eq('id', assetId)
        .single()
    ).data?.status,
  ).toBe('expired');
});
it('keeps a replaced QRIS in the library even after sweeping', async () => {
  const editor = await session('editor');
  async function attach() {
    const payload = await stage('qris', 'image/png', editor);
    const response = await post('confirm', payload, editor);
    expect(response.ok).toBe(true);
    await admin
      .from('weddings')
      .update({ gifts_config: { qris_media_id: payload.assetId } })
      .eq('id', weddingId)
      .throwOnError();
    return payload;
  }
  const first = await attach();
  const second = await attach();
  const active = await admin
    .from('media_assets')
    .select('id')
    .eq('wedding_id', weddingId)
    .eq('status', 'ready');
  expect(active.data).toHaveLength(2);
  const bucket = admin.storage.from('wedding-media');
  const path = await admin
    .from('media_assets')
    .select('storage_path')
    .eq('id', first.assetId)
    .single()
    .throwOnError();
  expect((await sweep()).ok).toBe(true);
  expect((await bucket.info(path.data.storage_path)).data).toBeTruthy();
  expect((await post('delete', first, editor)).status).toBe(200);
  expect((await post('delete', second, editor)).status).toBe(200);
});

it('protects shared files through unconfirmed, unauthorized and stale deletes and releases bytes once', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  const { url, used_bytes, size_bytes } = await (
    await post('confirm', payload, editor)
  ).json();
  expect(used_bytes).toBe(size_bytes);
  const id = payload.assetId;
  const wedding = () => admin.from('weddings');
  await wedding()
    .update({
      hero_media_id: id,
      og_image_media_id: id,
      gallery_items: [{ media_id: id }],
    })
    .eq('id', weddingId)
    .throwOnError();
  const confirmed = {
    ...payload,
    confirmedUses: ['gallery:1', 'hero', 'og_image'],
  };
  expect((await post('delete', confirmed, '')).status).toBe(401);
  expect((await post('delete', confirmed, await session())).status).toBe(403);
  expect((await post('delete', payload, editor)).status).toBe(409);
  await wedding()
    .update({ gallery_items: [] })
    .eq('id', weddingId)
    .throwOnError();
  expect((await post('delete', confirmed, editor)).status).toBe(409);
  expect((await fetch(url)).ok).toBe(true);
  const assets = await admin
    .from('media_assets')
    .select('size_bytes')
    .eq('wedding_id', weddingId)
    .eq('status', 'ready');
  expect(assets.data).toEqual([{ size_bytes }]);
  const result = await post(
    'delete',
    { ...payload, confirmedUses: ['hero', 'og_image'] },
    editor,
  );
  expect(await result.json()).toMatchObject({ used_bytes: 0 });
  expect(
    (
      await wedding()
        .select('hero_media_id,og_image_media_id')
        .eq('id', weddingId)
        .single()
    ).data,
  ).toEqual({ hero_media_id: null, og_image_media_id: null });
});

async function interruptMutation(
  route: 'confirm' | 'delete',
  payload: { assetId: string },
  editor: string,
  interruption: 'before commit' | 'after commit',
) {
  const { rpc, POST } =
    route === 'confirm'
      ? {
          rpc: 'confirm_media_upload',
          POST: (await import('@/app/api/media/confirm/route')).POST,
        }
      : {
          rpc: 'delete_media_asset',
          POST: (await import('@/app/api/media/delete/route')).POST,
        };
  const realFetch = globalThis.fetch;
  let offline = false;
  vi.stubGlobal(
    'fetch',
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = new URL(input instanceof Request ? input.url : String(input))
        .pathname;
      if (path.endsWith('/rpc/' + rpc)) {
        if (interruption === 'after commit') {
          const result = await realFetch(input, init);
          if (!result.ok) return result;
          await result.arrayBuffer();
        }
        offline = true;
      }
      if (offline && path.startsWith('/rest/v1/'))
        return Response.json(
          { message: 'database unavailable' },
          { status: 503 },
        );
      return realFetch(input, init);
    },
  );
  try {
    const request = new NextRequest(base + route, {
      method: 'POST',
      headers: { cookie: editor },
      body: JSON.stringify({ weddingId, assetId: payload.assetId }),
    });
    cookies.mockResolvedValueOnce(request.cookies);
    const result = await POST(request);
    expect(offline).toBe(true);
    expect(result.status).toBe(503);
  } finally {
    vi.unstubAllGlobals();
  }
}

it('preserves confirmed bytes when the database response is interrupted', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  await interruptMutation('confirm', payload, editor, 'after commit');
  expect((await sweep()).ok).toBe(true);
  const original = await fetch(galleryUrl(payload.path));
  expect(original.status).toBe(200);
  expect(Buffer.from(await original.arrayBuffer())).toEqual(png);
  expect((await post('delete', payload, editor)).ok).toBe(true);
});

it('keeps the original available when the database stays offline during deletion', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  const { url } = await (await post('confirm', payload, editor)).json();
  await interruptMutation('delete', payload, editor, 'before commit');
  const original = await fetch(url);
  expect(original.status).toBe(200);
  expect(Buffer.from(await original.arrayBuffer())).toEqual(png);
  expect((await post('delete', payload, editor)).status).toBe(200);
});

it.each(['before', 'after'])(
  'sweeps committed deletions after an interruption %s Storage cleanup',
  async (phase) => {
    const editor = await session('editor');
    const payload = await stage('gallery', 'image/png', editor);
    const { url } = await (await post('confirm', payload, editor)).json();
    const { data } = await admin
      .rpc('delete_media_asset', {
        p_asset_id: payload.assetId,
        p_confirmed_uses: [],
      })
      .single()
      .throwOnError();
    expect(data.used_bytes).toBe(0);
    expect((await fetch(url)).ok).toBe(true);
    await admin
      .rpc('prune_expired_media', { p_removed_paths: [data.storage_path] })
      .throwOnError();
    expect(
      (
        await admin
          .from('media_assets')
          .select('status')
          .eq('id', payload.assetId)
          .single()
          .throwOnError()
      ).data.status,
    ).toBe('expired');
    if (phase === 'after') {
      await admin.storage
        .from(data.bucket_id)
        .throwOnError()
        .remove([data.storage_path]);
      await admin
        .from('media_assets')
        .update({
          created_at: new Date(Date.now() - 25 * 3600000).toISOString(),
        })
        .eq('id', payload.assetId)
        .throwOnError();
    }
    expect((await sweep()).ok).toBe(true);
    expect((await fetch(url)).ok).toBe(false);
    const row = await admin
      .from('media_assets')
      .select('id')
      .eq('id', payload.assetId)
      .maybeSingle()
      .throwOnError();
    expect(row.data).toBeNull();
  },
);

function galleryUrl(path: string) {
  return admin.storage.from('wedding-media').getPublicUrl(path).data.publicUrl;
}

async function expectMissing(url: string) {
  const result = await fetch(url);
  expect(await result.json()).toMatchObject({ message: 'Object not found' });
}

it('sweeps an interrupted upload that never reached the database after its reservation expires', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  await interruptMutation('confirm', payload, editor, 'before commit');
  const url = galleryUrl(payload.path);
  expect((await fetch(url)).ok).toBe(true);
  await admin
    .from('media_assets')
    .update({ created_at: new Date(Date.now() - 960000).toISOString() })
    .eq('id', payload.assetId)
    .throwOnError();
  expect((await sweep()).ok).toBe(true);
  await expectMissing(url);
});

it('sweeps a committed deletion when the database response is interrupted', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  const { url } = await (await post('confirm', payload, editor)).json();
  await interruptMutation('delete', payload, editor, 'after commit');
  expect((await fetch(url)).ok).toBe(true);
  expect((await sweep()).ok).toBe(true);
  await expectMissing(url);
});

it('reclaims the file when confirmation rolls back at the storage limit', async () => {
  const editor = await session('editor');
  const payload = await stage('gallery', 'image/png', editor);
  // Leave exactly the one reserved byte for a PNG whose verified size is larger.
  const reservations = Array.from({ length: 10 }, (_, i) => ({
    wedding_id: weddingId,
    storage_path: weddingId + '/quota/' + i,
    bucket_id: 'wedding-media',
    category: 'gallery',
    mime_type: 'image/png',
    size_bytes: i === 0 ? 5242879 : 5242880,
  }));
  await admin.from('media_assets').insert(reservations).throwOnError();
  try {
    const result = await post('confirm', payload, editor);
    expect(result.status).toBe(409);
    expect((await sweep()).ok).toBe(true);
    await expectMissing(galleryUrl(payload.path));
  } finally {
    await admin
      .from('media_assets')
      .delete()
      .eq('wedding_id', weddingId)
      .in(
        'storage_path',
        reservations.map((row) => row.storage_path),
      )
      .throwOnError();
  }
});

it('restricts Studio private uploads and deletion to the verified Studio Design', async () => {
  const editor = await session('admin');
  const outsider = await session();
  const studio = crypto.randomUUID();
  const other = crypto.randomUUID();
  const db = () => admin.from('designs');
  await db()
    .insert(
      [studio, other].map((id) => ({ id, kind: 'studio', name: 'Studio' })),
    )
    .throwOnError();
  const request = (
    route: string,
    body: object,
    auth = editor,
    design = studio,
  ) =>
    post(
      route,
      { weddingId: undefined, studioDesignId: design, ...body },
      auth,
    );
  const input = {
    category: 'ai_reference',
    mimeType: 'image/png',
    sizeBytes: png.length,
  };
  try {
    expect((await request('reserve', input, '')).status).toBe(401);
    expect((await request('reserve', input, outsider)).status).toBe(403);
    expect(
      (await request('reserve', { ...input, category: 'hero' })).status,
    ).toBe(400);
    expect(
      (await request('reserve', { ...input, sizeBytes: 5242881 })).status,
    ).toBe(400);
    const reservation = await request('reserve', input);
    expect(reservation.status).toBe(200);
    const { asset_id: assetId, signedUrl, path } = await reservation.json();
    expect(path).toMatch(new RegExp('^studio/' + studio + '/'));
    const upload = await fetch(signedUrl, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: png,
    });
    expect(upload.ok).toBe(true);
    expect((await request('confirm', { assetId }, editor, other)).status).toBe(
      404,
    );
    expect((await request('confirm', { assetId }, outsider)).status).toBe(403);
    expect((await request('confirm', { assetId })).status).toBe(200);
    const row = await admin
      .from('media_assets')
      .select('wedding_id,status,size_bytes')
      .eq('id', assetId)
      .single()
      .throwOnError();
    expect(row.data).toEqual({
      wedding_id: null,
      status: 'ready',
      size_bytes: png.length,
    });
    await verifyPreview(studio, assetId, editor, outsider);
    expect((await preview(other, assetId, editor)).status).toBe(404);
    expect((await generate(other, [assetId], editor)).status).toBe(400);
    expect((await request('delete', { assetId }, editor, other)).status).toBe(
      404,
    );
    expect((await request('delete', { assetId }, outsider)).status).toBe(403);
    expect((await request('delete', { assetId })).status).toBe(200);
    expect(
      (await admin.storage.from('design-references').info(path)).data,
    ).toBeNull();
  } finally {
    await db().delete().in('id', [studio, other]).throwOnError();
  }
});

const designApi = (design: string) =>
  new URL('/api/designs/' + design + '/', base);
function preview(design: string, id: string, cookie: string) {
  return fetch(new URL('references/' + id, designApi(design)), {
    headers: { cookie },
  });
}
function generate(design: string, referenceIds: string[], cookie: string) {
  return fetch(new URL('generate', designApi(design)), {
    method: 'POST',
    headers: { cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({ referenceIds }),
  });
}
async function verifyPreview(
  design: string,
  id: string,
  author: string,
  outsider: string,
) {
  expect((await preview(design, id, '')).status).toBe(401);
  expect((await preview(design, id, outsider)).status).toBe(404);
  const response = await preview(design, id.toUpperCase(), author);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(response.headers.get('content-type')).toBe('image/webp');
  expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(0);
}

it('prevents cross-Wedding thumbnails and generation even for a member of both Weddings', async () => {
  const actor = await session('editor');
  const otherWedding = crypto.randomUUID();
  const design = crypto.randomUUID(),
    other = crypto.randomUUID();
  await admin
    .from('weddings')
    .insert({ id: otherWedding, slug: 'ref-' + otherWedding })
    .throwOnError();
  const upload = await stage('ai_reference', 'image/png', actor);
  try {
    await admin
      .from('wedding_collaborators')
      .insert({
        wedding_id: otherWedding,
        user_id: users.at(-1)!,
        role: 'editor',
      })
      .throwOnError();
    await admin
      .from('designs')
      .insert(
        [
          { id: design, wedding_id: weddingId },
          { id: other, wedding_id: otherWedding },
        ].map((row) => ({ ...row, kind: 'community', name: 'Test' })),
      )
      .throwOnError();
    expect((await post('confirm', upload, actor)).status).toBe(200);
    await verifyPreview(design, upload.assetId, actor, await session());
    expect((await preview(other, upload.assetId, actor)).status).toBe(404);
    expect((await generate(other, [upload.assetId], actor)).status).toBe(400);
    expect(
      (await generate(design, Array(4).fill(upload.assetId), actor)).status,
    ).toBe(400);
    expect(
      (await post('delete', { ...upload, weddingId: otherWedding }, actor))
        .status,
    ).toBe(404);
  } finally {
    await post('delete', upload, actor);
    await admin.from('weddings').delete().eq('id', otherWedding).throwOnError();
  }
});

it('rejects a truncated raster even when the declared format and byte count match', async () => {
  const editor = await session('editor');
  const bytes = png.subarray(0, 65);
  const reservation = await post(
    'reserve',
    {
      category: 'ai_reference',
      mimeType: 'image/png',
      sizeBytes: bytes.length,
    },
    editor,
  );
  const { asset_id: assetId, signedUrl } = await reservation.json();
  const result = await fetch(signedUrl, {
    method: 'PUT',
    headers: { 'content-type': 'image/png' },
    body: bytes,
  });
  expect(result.ok).toBe(true);
  expect((await post('confirm', { assetId }, editor)).status).toBe(400);
  const { data } = await admin
    .from('media_assets')
    .select('status')
    .eq('id', assetId)
    .single()
    .throwOnError();
  expect(data.status).toBe('expired');
});
