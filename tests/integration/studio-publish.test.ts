import { execFileSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  createStudioDesignAction,
  publishStudioVersionAction,
  toggleStudioDesignPublishAction,
} from '@/app/(saas)/(admin)/admin/studio-designs/actions';
import { GET as getDesignCss } from '@/app/api/designs/[versionId]/style.css/route';
import { switchVersion } from '@/components/canvas/actions';
import { saveManualVersion } from '@/components/canvas/save';
import { starterCss } from '@/lib/designs/starter';
import { loadStudio } from '@/lib/designs/studio';
import { getPublicGalleryDesignDetail } from '@/lib/gallery/data';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { updateTag } from 'next/cache';

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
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

const admin = createSupabaseAdminClient();
const createdUsers: string[] = [];
const createdDesigns: string[] = [];
const createdWeddings: string[] = [];

async function createSession(isSaasAdmin: boolean) {
  const email = `studio-pub-${crypto.randomUUID()}@example.com`;
  const password = crypto.randomUUID();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { is_saas_admin: isSaasAdmin },
  });
  if (error || !data.user) throw error ?? new Error('Could not create user');
  createdUsers.push(data.user.id);

  const jar = new Map<string, string>();
  const getAll = () => Array.from(jar, ([name, value]) => ({ name, value }));
  const client = await createSupabaseServerClient({
    getAll,
    setAll: (items) => items.forEach((item) => jar.set(item.name, item.value)),
  });
  const signIn = await client.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  return { userId: data.user.id, client, getAll };
}

function setSignedOut() {
  cookies.mockResolvedValue({ getAll: () => [] });
}

function cssRequest(versionId: string) {
  return getDesignCss(
    new Request(`https://example.com/api/designs/${versionId}/style.css`),
    { params: Promise.resolve({ versionId }) },
  );
}

describe('Studio Design explicit publication lifecycle (#109)', () => {
  let adminSession: Awaited<ReturnType<typeof createSession>>;
  let memberSession: Awaited<ReturnType<typeof createSession>>;
  let targetWeddingId: string;

  beforeAll(async () => {
    adminSession = await createSession(true);
    memberSession = await createSession(false);

    targetWeddingId = crypto.randomUUID();
    createdWeddings.push(targetWeddingId);
    await admin
      .from('weddings')
      .insert({
        id: targetWeddingId,
        slug: `studio-remix-${targetWeddingId.slice(0, 8)}`,
      })
      .throwOnError();
    await admin
      .from('wedding_collaborators')
      .insert({
        wedding_id: targetWeddingId,
        user_id: memberSession.userId,
        role: 'owner',
      })
      .throwOnError();
  });

  afterAll(async () => {
    for (const id of createdWeddings) {
      await admin.from('weddings').delete().eq('id', id);
    }
    for (const id of createdDesigns) {
      await admin.from('designs').delete().eq('id', id);
    }
    for (const id of createdUsers) {
      await admin.auth.admin.deleteUser(id);
    }
  });

  it('migrated existing listed Studio Designs to studio_published_version_id without changing visible version', async () => {
    const { data } = await admin
      .from('designs')
      .select('id, current_version_id, studio_published_version_id')
      .eq('kind', 'studio')
      .eq('studio_published', true)
      .in('id', [
        '019c0000-0000-7000-8000-000000000001',
        '019c0000-0000-7000-8000-000000000002',
      ])
      .throwOnError();

    expect(data).toHaveLength(2);
    for (const row of data) {
      expect(row.studio_published_version_id).toBe(row.current_version_id);
      expect(row.studio_published_version_id).not.toBeNull();
    }
  });

  it('isolates working edits from public consumers, enforces auth boundaries, and preserves existing Remix snapshots', async () => {
    // 1. Admin creates an unlisted Studio Design -> stays private.
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    const created = await createStudioDesignAction({
      name: `Studio Lifecycle ${crypto.randomUUID().slice(0, 6)}`,
      studioPriceIdr: 0,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const designId = created.designId;
    createdDesigns.push(designId);

    const { data: initialDesign } = await admin
      .from('designs')
      .select(
        'current_version_id, studio_published, studio_published_version_id',
      )
      .eq('id', designId)
      .single()
      .throwOnError();
    const v1Id = initialDesign.current_version_id!;
    expect(initialDesign.studio_published).toBe(false);
    expect(initialDesign.studio_published_version_id).toBeNull();

    // Unlisted work stays private across gallery, detail, CSS, and Remix.
    const { data: unlistedListing } = await admin
      .from('public_gallery_designs')
      .select('design_version_id')
      .eq('design_id', designId)
      .maybeSingle()
      .throwOnError();
    expect(unlistedListing).toBeNull();
    expect(await getPublicGalleryDesignDetail(designId)).toBeNull();

    setSignedOut();
    expect((await cssRequest(v1Id)).status).toBe(404);
    cookies.mockResolvedValue({ getAll: memberSession.getAll });
    expect((await cssRequest(v1Id)).status).toBe(404);
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    const adminDraftCss = await cssRequest(v1Id);
    expect(adminDraftCss.status).toBe(200);
    expect(adminDraftCss.headers.get('cache-control')).toBe(
      'private, no-store',
    );

    const unlistedRemix = await memberSession.client.rpc(
      'create_remix_design',
      {
        p_source_design_id: designId,
        p_target_wedding_id: targetWeddingId,
      },
    );
    expect(unlistedRemix.error?.code).toBe('42501');

    // 2. Auth boundary checks: signed-out and non-admin cannot publish at server or DB boundaries.
    setSignedOut();
    const signedOutPublish = await publishStudioVersionAction({
      designId,
      versionId: v1Id,
      studioPublished: true,
    });
    expect(signedOutPublish.ok).toBe(false);

    cookies.mockResolvedValue({ getAll: memberSession.getAll });
    const nonAdminPublish = await publishStudioVersionAction({
      designId,
      versionId: v1Id,
      studioPublished: true,
    });
    expect(nonAdminPublish.ok).toBe(false);
    const nonAdminToggle = await toggleStudioDesignPublishAction({
      designId,
      studioPublished: true,
    });
    expect(nonAdminToggle.ok).toBe(false);

    // Direct DB write by non-admin to studio_published_version_id is blocked.
    const directDbHack = await memberSession.client
      .from('designs')
      .update({
        studio_published: true,
        studio_published_version_id: v1Id,
      })
      .eq('id', designId);
    expect(directDbHack.error).toBeNull();
    const { data: afterHack } = await admin
      .from('designs')
      .select('studio_published, studio_published_version_id')
      .eq('id', designId)
      .single()
      .throwOnError();
    expect(afterHack.studio_published).toBe(false);
    expect(afterHack.studio_published_version_id).toBeNull();

    // Non-admin community design insert cannot set studio_published_version_id.
    const communityInsertHack = await memberSession.client
      .from('designs')
      .insert({
        kind: 'community',
        wedding_id: targetWeddingId,
        name: 'Forbidden Studio Pointer',
        studio_published_version_id: v1Id,
      });
    expect(communityInsertHack.error).not.toBeNull();

    // Admin cannot point studio_published_version_id to another design's version.
    const crossDesignUpdate = await adminSession.client
      .from('designs')
      .update({
        studio_published: true,
        studio_published_version_id: '019c0000-0000-7000-8000-000000000101',
      })
      .eq('id', designId);
    expect(crossDesignUpdate.error?.code).toBe('42501');

    // 3. Explicit publish v1 by SaaS Admin.
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    vi.mocked(updateTag).mockClear();
    expect(
      await publishStudioVersionAction({
        designId,
        versionId: v1Id,
        studioPublished: true,
      }),
    ).toEqual({ ok: true });
    expect(updateTag).toHaveBeenCalledWith(`gallery:${designId}`);
    expect(updateTag).toHaveBeenCalledWith(`design-version:${v1Id}`);

    // All public consumers resolve v1.
    const { data: listingV1 } = await admin
      .from('public_gallery_designs')
      .select('design_version_id')
      .eq('design_id', designId)
      .single()
      .throwOnError();
    expect(listingV1.design_version_id).toBe(v1Id);
    expect(
      (await getPublicGalleryDesignDetail(designId))?.designVersionId,
    ).toBe(v1Id);
    setSignedOut();
    expect((await cssRequest(v1Id)).status).toBe(200);

    // Remix A captures v1 snapshot.
    const { data: remixARows } = await memberSession.client
      .rpc('create_remix_design', {
        p_source_design_id: designId,
        p_target_wedding_id: targetWeddingId,
        p_name: 'Remix A from v1',
      })
      .throwOnError();
    const remixAVersionId = remixARows[0]!.design_version_id;
    const { data: remixAVersion } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('id', remixAVersionId)
      .single()
      .throwOnError();

    // 4. Admin saves private working v2 -> working changes, public stays v1!
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    vi.mocked(updateTag).mockClear();
    const saveError = await saveManualVersion({
      designId,
      parentVersionId: v1Id,
      tokens: {},
      googleFonts: [],
      cssOverrides: `${starterCss}\n.tw-invitation-root { color: #123456; }`,
    });
    expect(saveError).toBeNull();
    expect(updateTag).not.toHaveBeenCalled();

    const { data: v2Row } = await admin
      .from('design_versions')
      .select('id, sanitized_css')
      .eq('design_id', designId)
      .eq('version_number', 2)
      .single()
      .throwOnError();
    const v2Id = v2Row.id;
    expect(v2Row.sanitized_css).toContain('#123456');

    const studioModel = await loadStudio(null, designId);
    expect(studioModel.working.id).toBe(v2Id);
    expect(studioModel.published).toBe(v1Id);

    // Public consumers STILL serve v1; v2 CSS stays private (404 signed-out/non-admin, 200 private admin).
    const { data: listingStillV1 } = await admin
      .from('public_gallery_designs')
      .select('design_version_id')
      .eq('design_id', designId)
      .single()
      .throwOnError();
    expect(listingStillV1.design_version_id).toBe(v1Id);
    expect(
      (await getPublicGalleryDesignDetail(designId))?.designVersionId,
    ).toBe(v1Id);
    setSignedOut();
    expect((await cssRequest(v2Id)).status).toBe(404);
    expect((await cssRequest(v1Id)).status).toBe(200);
    cookies.mockResolvedValue({ getAll: memberSession.getAll });
    expect((await cssRequest(v2Id)).status).toBe(404);
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    expect((await cssRequest(v2Id)).status).toBe(200);

    // New Remix B while v2 is private still copies v1 snapshot.
    const { data: remixBRows } = await memberSession.client
      .rpc('create_remix_design', {
        p_source_design_id: designId,
        p_target_wedding_id: targetWeddingId,
        p_name: 'Remix B before Update Gallery',
      })
      .throwOnError();
    const { data: remixBVersion } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('id', remixBRows[0]!.design_version_id)
      .single()
      .throwOnError();
    expect(remixBVersion.sanitized_css).toBe(remixAVersion.sanitized_css);
    expect(remixBVersion.sanitized_css).not.toContain('#123456');

    // Onboarding (create_wedding) while v2 is private also copies v1 snapshot.
    const onboardedSlug = `onboard-v1-${crypto.randomUUID().slice(0, 8)}`;
    const { data: onboardedRows } = await memberSession.client
      .rpc('create_wedding', {
        p_slug: onboardedSlug,
        p_locale: 'en',
        p_default_timezone: 'Asia/Jakarta',
        p_partners: [
          { full_name: 'Alya Putri', nickname: 'Alya', role_label: 'Bride' },
          {
            full_name: 'Dimas Pratama',
            nickname: 'Dimas',
            role_label: 'Groom',
          },
        ],
        p_title: 'Ceremony',
        p_start_at: '2027-06-01T10:00:00',
        p_venue_name: 'Garden Hall',
        p_display_name: 'Alya',
        p_source_design_id: designId,
      })
      .throwOnError();
    createdWeddings.push(onboardedRows[0]!.wedding_id);
    const { data: onboardedVersion } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('design_id', onboardedRows[0]!.design_id)
      .single()
      .throwOnError();
    expect(onboardedVersion.sanitized_css).not.toContain('#123456');

    // 5. Switch working version back to v1, then Update Gallery explicitly to v2.
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    expect(
      await switchVersion({ weddingId: null, designId, versionId: v1Id }),
    ).toBeNull();
    vi.mocked(updateTag).mockClear();
    expect(
      await publishStudioVersionAction({
        designId,
        versionId: v2Id,
        studioPublished: true,
      }),
    ).toEqual({ ok: true });
    expect(updateTag).toHaveBeenCalledWith(`design-version:${v1Id}`);
    expect(updateTag).toHaveBeenCalledWith(`design-version:${v2Id}`);

    // Working remains v1; public is now v2!
    const { data: afterUpdateGallery } = await admin
      .from('designs')
      .select('current_version_id, studio_published_version_id')
      .eq('id', designId)
      .single()
      .throwOnError();
    expect(afterUpdateGallery.current_version_id).toBe(v1Id);
    expect(afterUpdateGallery.studio_published_version_id).toBe(v2Id);

    setSignedOut();
    expect((await cssRequest(v2Id)).status).toBe(200);
    expect((await cssRequest(v1Id)).status).toBe(404);
    expect(
      (await getPublicGalleryDesignDetail(designId))?.designVersionId,
    ).toBe(v2Id);

    // New Remix C gets v2 snapshot; existing Remix A retains v1 snapshot!
    const { data: remixCRows } = await memberSession.client
      .rpc('create_remix_design', {
        p_source_design_id: designId,
        p_target_wedding_id: targetWeddingId,
        p_name: 'Remix C after Update Gallery',
      })
      .throwOnError();
    const { data: remixCVersion } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('id', remixCRows[0]!.design_version_id)
      .single()
      .throwOnError();
    expect(remixCVersion.sanitized_css).toContain('#123456');

    const { data: remixAAfter } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('id', remixAVersionId)
      .single()
      .throwOnError();
    expect(remixAAfter.sanitized_css).toBe(remixAVersion.sanitized_css);
    expect(remixAAfter.sanitized_css).not.toContain('#123456');

    // 6. Explicit Unpublish clears studio_published_version_id without altering working or existing Remixes.
    cookies.mockResolvedValue({ getAll: adminSession.getAll });
    vi.mocked(updateTag).mockClear();
    expect(
      await publishStudioVersionAction({
        designId,
        versionId: v2Id,
        studioPublished: false,
      }),
    ).toEqual({ ok: true });
    expect(updateTag).toHaveBeenCalledWith(`design-version:${v2Id}`);

    setSignedOut();
    expect((await cssRequest(v2Id)).status).toBe(404);
    expect(await getPublicGalleryDesignDetail(designId)).toBeNull();
    const { data: remixCAfterUnpublish } = await admin
      .from('design_versions')
      .select('sanitized_css')
      .eq('id', remixCRows[0]!.design_version_id)
      .single()
      .throwOnError();
    expect(remixCAfterUnpublish.sanitized_css).toContain('#123456');
  });
});
