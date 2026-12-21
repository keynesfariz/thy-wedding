import { renameDesign } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/designs/actions';
import { loadStudio } from '@/lib/designs/studio';
import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { loadPreview } from '@/lib/designs/preview';
import {
  publishVersion,
  switchVersion,
  previewVersion,
} from '@/components/canvas/actions';
import { cacheLife, cacheTag, updateTag, revalidateTag } from 'next/cache';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { GET } from '@/app/api/designs/[versionId]/style.css/route';

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});
const admin = createSupabaseAdminClient();
const names = [
  'Botanical Sage',
  'Warm Champagne Celebration',
  'Midnight Navy & Gold',
  'Vintage Sepia Film',
];
function studioCatalog() {
  return admin
    .from('public_gallery_designs')
    .select('name, design_version_id, published_at')
    .eq('kind', 'studio')
    .in('name', names)
    .order('design_id')
    .throwOnError();
}
it('keeps the four scoped Studio Designs unchanged on reseeding', async () => {
  const { data } = await studioCatalog();
  execFileSync('supabase', ['db', 'query', '-f', 'supabase/studio.sql']);
  expect((await studioCatalog()).data).toEqual(data);
  expect(data.map((row) => row.name)).toEqual(names);
  for (const row of data) {
    const { data: version } = await admin
      .from('design_versions')
      .select('*')
      .eq('id', row.design_version_id!)
      .single()
      .throwOnError();
    expect(version).toMatchObject({ version_number: 1, source: 'studio_seed' });
    expect(version.sanitized_css).not.toMatch(
      /url\s*\(|image-set\s*\(|@import|@font-face|position:\s*fixed|z-index:\s*(?:4[1-9]|[5-9]\d|\d{3})/i,
    );
    expect(version.tokens_json).toHaveProperty('--tw-logo-color');
    expect(version.google_fonts_json).toContainEqual(expect.any(String));
    for (const hook of ['hero', 'occasion', 'rsvp', 'gift', 'faq'])
      expect(version.sanitized_css).toContain(
        '.tw-invitation-root .tw-' + hook,
      );
  }
});

const cookies = vi.hoisted(() => vi.fn());
vi.mock('next/headers', () => ({ cookies }));
vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
  io: vi.fn(),
  refresh: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
}));
const weddingId = crypto.randomUUID();
const designId = crypto.randomUUID();
const versionId = crypto.randomUUID();
const users: string[] = [];
beforeAll(async () => {
  await admin
    .from('weddings')
    .insert({ id: weddingId, slug: 'css-' + weddingId })
    .throwOnError();
  await admin
    .from('designs')
    .insert({
      id: designId,
      name: 'Community',
      kind: 'community',
      wedding_id: weddingId,
      tier: 'exclusive',
    })
    .throwOnError();
  await admin
    .from('design_versions')
    .insert({
      id: versionId,
      design_id: designId,
      version_number: 1,
      source: 'manual',
      tokens_json: {},
      sanitized_css: '.tw-invitation-root{}',
      sanitizer_version: '1',
    })
    .throwOnError();
});
afterAll(async () => {
  await admin.from('weddings').delete().eq('id', weddingId).throwOnError();
  for (const id of users) await admin.auth.admin.deleteUser(id);
});
async function login(role: string) {
  const password = crypto.randomUUID();
  const email = crypto.randomUUID() + '@example.com';
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { is_saas_admin: role === 'admin' },
  });
  if (error) throw error;
  users.push(data.user.id);
  if (role === 'editor' || role === 'owner')
    await admin
      .from('wedding_collaborators')
      .insert({ wedding_id: weddingId, user_id: data.user.id, role })
      .throwOnError();
  const jar = new Map<string, string>();
  const getAll = () => Array.from(jar, ([name, value]) => ({ name, value }));
  const client = await createSupabaseServerClient({
    getAll,
    setAll: (items) => items.forEach((item) => jar.set(item.name, item.value)),
  });
  const result = await client.auth.signInWithPassword({ email, password });
  if (result.error) throw result.error;
  cookies.mockResolvedValue({ getAll });
  return client;
}
function request(id: string = versionId) {
  return GET(
    new Request('https://example.com/api/designs/' + id + '/style.css'),
    { params: Promise.resolve({ versionId: id }) },
  );
}
it('rejects signed-out draft requests', async () => {
  cookies.mockResolvedValue({ getAll: () => [] });
  expect((await request()).status).toBe(404);
  expect(cacheLife).toHaveBeenLastCalledWith('minutes');
  expect(cacheTag).toHaveBeenLastCalledWith('design-version:' + versionId);
});
it.each([
  ['editor', 200],
  ['admin', 200],
  ['stranger', 404],
] as const)('checks draft access for %s', async (role, status) => {
  await login(role);
  const response = await request();
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe(
    status === 200 ? 'private, no-store' : 'no-store',
  );
});
it('serves Studio, exclusive live and gallery styles without cookies and hides unpublished styles', async () => {
  cookies.mockClear();
  expect((await request('019c0000-0000-7000-8000-000000000101')).status).toBe(
    200,
  );
  await admin
    .from('weddings')
    .update({ status: 'published', published_design_version_id: versionId })
    .eq('id', weddingId)
    .throwOnError();
  expect((await request()).status).toBe(200);
  await admin
    .from('designs')
    .update({ showcase_in_gallery: true })
    .eq('id', designId)
    .throwOnError();
  expect((await request()).status).toBe(200);
  expect(cookies).not.toHaveBeenCalled();
  expect(cacheLife).toHaveBeenLastCalledWith('days');
  expect(cacheTag).toHaveBeenLastCalledWith('design-version:' + versionId);
  await admin
    .from('weddings')
    .update({ status: 'unpublished' })
    .eq('id', weddingId)
    .throwOnError();
  cookies.mockResolvedValue({ getAll: () => [] });
  expect((await request()).status).toBe(404);
});

it('requires authentication even for a Demo and denies cross-account access', async () => {
  cookies.mockResolvedValue({ getAll: () => [] });
  await expect(loadPreview(weddingId, versionId, true)).rejects.toThrow(
    'NEXT_REDIRECT',
  );
  await login('stranger');
  await expect(loadPreview(weddingId, versionId, true)).rejects.toThrow('404');
  await expect(
    switchVersion({ weddingId, designId, versionId: versionId }),
  ).resolves.toBeTruthy();
  await expect(
    publishVersion({ weddingId, designId, versionId: versionId }),
  ).resolves.toBe('Owner only');
});
it('allows admin preview, but only of the requested Wedding’s versions', async () => {
  await login('admin');
  expect(await renameDesign(weddingId, designId, 'Admin draft')).toBeNull();
  expect((await loadPreview(weddingId, versionId, false)).wedding.id).toBe(
    weddingId,
  );
  await expect(
    loadPreview(weddingId, '019c0000-0000-7000-8000-000000000101', false),
  ).rejects.toThrow('404');
  await expect(
    publishVersion({ weddingId, designId, versionId: versionId }),
  ).resolves.toBe('Owner only');
});
it('lets Collaborators switch the working version without changing publication', async () => {
  await admin
    .from('weddings')
    .update({ published_design_version_id: versionId })
    .eq('id', weddingId)
    .throwOnError();
  const db = await login('editor');
  expect(
    await switchVersion({ weddingId, designId, versionId: versionId }),
  ).toBeNull();
  expect((await loadPreview(weddingId, undefined, true)).versionId).toBe(
    versionId,
  );
  const studio = await loadStudio(weddingId, designId);
  expect(studio.publishGate).toBe('owner');
  expect(studio.baseCss).toContain('.tw-invitation-root');
  expect(
    await previewVersion({ weddingId, designId, versionId: versionId }),
  ).toMatchObject({
    id: versionId,
  });
  expect(
    await publishVersion({ weddingId, designId, versionId: versionId }),
  ).toBe('Owner only');
  const { error } = await db
    .from('weddings')
    .update({ published_design_version_id: null })
    .eq('id', weddingId);
  expect(error?.code).toBe('42501');
});
it('publishes as a paid Owner and expires both versions and the gallery listing', async () => {
  await admin
    .from('weddings')
    .update({ published_design_version_id: versionId })
    .eq('id', weddingId)
    .throwOnError();
  await admin
    .from('designs')
    .update({ showcase_in_gallery: true })
    .eq('id', designId)
    .throwOnError();
  await login('owner');
  vi.mocked(updateTag).mockClear();
  vi.mocked(revalidateTag).mockClear();
  const next = crypto.randomUUID();
  await admin
    .from('design_versions')
    .insert({
      id: next,
      design_id: designId,
      version_number: 2,
      source: 'manual',
      tokens_json: {},
      sanitized_css: '.tw-invitation-root{color:red}',
      sanitizer_version: '1',
    })
    .throwOnError();
  expect(await publishVersion({ weddingId, designId, versionId: next })).toBe(
    'Pay to Publish',
  );
  await admin
    .from('weddings')
    .update({ is_paid: true })
    .eq('id', weddingId)
    .throwOnError();
  expect(await publishVersion({ weddingId, designId, versionId: next })).toBe(
    'Pay Exclusive Design Upgrade',
  );
  await admin
    .from('designs')
    .update({ exclusive_billing_status: 'paid' })
    .eq('id', designId)
    .throwOnError();
  expect(
    await publishVersion({ weddingId, designId, versionId: next }),
  ).toBeNull();
  expect(vi.mocked(updateTag).mock.calls.flat().sort()).toEqual(
    [
      'wedding:' + weddingId,
      'wedding-slug:css-' + weddingId,
      'design-version:' + versionId,
      'design-version:' + next,
      'gallery:' + designId,
    ].sort(),
  );
  expect(revalidateTag).toHaveBeenCalledWith('gallery', 'max');
  expect(await (await request(next)).text()).toContain('color:red');
});

it('expires the gallery entry and listing when renaming an Open Design', async () => {
  await login('editor');
  await admin
    .from('designs')
    .update({ tier: 'open', showcase_in_gallery: false })
    .eq('id', designId)
    .throwOnError();
  vi.mocked(updateTag).mockClear();
  vi.mocked(revalidateTag).mockClear();
  expect(await renameDesign(weddingId, designId, 'Open Design')).toBeNull();
  expect(updateTag).toHaveBeenCalledWith('gallery:' + designId);
  expect(revalidateTag).toHaveBeenCalledWith('gallery', 'max');
});

it('mounts Studio Designs only for SaaS Admins with demo content and no wallet requirement', async () => {
  const studio = '019c0000-0000-7000-8000-000000000001';
  const saved = '019c0000-0000-7000-8000-000000000101';
  await login('stranger');
  await expect(loadStudio(null, studio)).rejects.toThrow('404');
  await expect(loadPreview(null, saved, true)).rejects.toThrow('404');
  await login('admin');
  await expect(loadStudio(null, designId)).rejects.toThrow('404');
  const model = await loadStudio(null, studio);
  expect(model).toMatchObject({
    weddingId: null,
    credits: null,
    working: { id: saved },
    wedding: { id: 'gallery-demo' },
  });
  expect(
    (await loadPreview(null, saved, true)).wedding.partners[0].nickname,
  ).toBe('Jane');
});
