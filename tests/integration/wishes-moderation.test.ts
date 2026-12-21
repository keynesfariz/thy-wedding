import { execFileSync } from 'node:child_process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Database } from '@/lib/supabase/database.types';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { cacheTags } from '@/lib/cache/tags';
import { shouldShowBurstQuarantineBanner } from '@/lib/wishes/moderation';

const state = vi.hoisted(() => ({
  activeClient: null as SupabaseClient<Database> | null,
  activeWeddingId: '',
  activeRole: 'owner' as 'owner' | 'editor',
  updateTag: vi.fn(),
}));

vi.mock('next/cache', () => ({
  updateTag: state.updateTag,
  revalidateTag: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({
  getWedding: vi.fn(async (weddingId: string) => ({
    wedding: { id: weddingId, slug: 'wishes-mod-test' },
    role: state.activeRole,
  })),
}));

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => {
    if (!state.activeClient) {
      throw new Error('No active test client configured');
    }
    return state.activeClient;
  }),
}));

import {
  deleteWish,
  moderateWish,
  saveCoupleReply,
  updateWishSettings,
} from '@/lib/wishes/actions';

function hydrateLocalSupabaseEnv(): { url: string; anonKey: string } {
  const raw = execFileSync('supabase', ['status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const status = JSON.parse(raw) as {
    API_URL: string;
    ANON_KEY: string;
    PUBLISHABLE_KEY?: string;
    SERVICE_ROLE_KEY: string;
  };
  Object.assign(process.env, {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      status.PUBLISHABLE_KEY ?? status.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  });
  return { url: status.API_URL, anonKey: status.ANON_KEY };
}

async function createSignedInClient(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  env: { url: string; anonKey: string },
  email: string,
): Promise<{ userId: string; client: SupabaseClient<Database> }> {
  const password = 'TestPassword123!';
  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (createError || !created.user) {
    throw createError ?? new Error('Failed to create test user');
  }

  const client = createClient<Database>(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInError) throw signInError;

  return { userId: created.user.id, client };
}

describe('Dashboard Wishes moderation RLS & cache invalidation integration', () => {
  const runId = crypto.randomUUID().slice(0, 8);
  const weddingId = crypto.randomUUID();
  const pendingWishId = crypto.randomUUID();
  const approvedWishId = crypto.randomUUID();
  const createdUsers: string[] = [];

  let admin: ReturnType<typeof createSupabaseAdminClient>;
  let ownerClient: SupabaseClient<Database>;
  let editorClient: SupabaseClient<Database>;
  let outsiderClient: SupabaseClient<Database>;

  beforeAll(async () => {
    const env = hydrateLocalSupabaseEnv();
    admin = createSupabaseAdminClient();

    const [owner, editor, outsider] = await Promise.all([
      createSignedInClient(admin, env, `wishes-owner-${runId}@example.com`),
      createSignedInClient(admin, env, `wishes-editor-${runId}@example.com`),
      createSignedInClient(admin, env, `wishes-outsider-${runId}@example.com`),
    ]);
    createdUsers.push(owner.userId, editor.userId, outsider.userId);
    ownerClient = owner.client;
    editorClient = editor.client;
    outsiderClient = outsider.client;

    await admin
      .from('weddings')
      .insert({
        id: weddingId,
        slug: `wishes-mod-${runId}`,
        status: 'published',
        is_paid: true,
        wishes_require_approval: false,
        wishes_token_only: false,
      })
      .throwOnError();

    await admin
      .from('wedding_collaborators')
      .insert([
        { wedding_id: weddingId, user_id: owner.userId, role: 'owner' },
        { wedding_id: weddingId, user_id: editor.userId, role: 'editor' },
      ])
      .throwOnError();

    await admin
      .from('wedding_features')
      .insert({
        wedding_id: weddingId,
        feature_key: 'smart_rsvp',
        enabled: true,
        is_paid_feature: true,
        billing_status: 'paid',
        sort_order: 1,
      })
      .throwOnError();

    await admin
      .from('wishes')
      .insert([
        {
          id: pendingWishId,
          wedding_id: weddingId,
          author_name: 'Burst Guest',
          message: 'Congratulations!',
          moderation_status: 'pending',
        },
        {
          id: approvedWishId,
          wedding_id: weddingId,
          author_name: 'Published Guest',
          message: 'Happy wedding day!',
          moderation_status: 'approved',
        },
      ])
      .throwOnError();
  });

  afterAll(async () => {
    if (!admin) return;
    await admin.from('weddings').delete().eq('id', weddingId);
    await Promise.all(
      createdUsers.map((id) => admin.auth.admin.deleteUser(id)),
    );
  });

  it('triggers burst-quarantine alert when wishes_require_approval is false and pending wishes exist', async () => {
    const [{ data: wedding }, { count }] = await Promise.all([
      ownerClient
        .from('weddings')
        .select('wishes_require_approval')
        .eq('id', weddingId)
        .single()
        .throwOnError(),
      ownerClient
        .from('wishes')
        .select('id', { count: 'exact', head: true })
        .eq('wedding_id', weddingId)
        .eq('moderation_status', 'pending')
        .throwOnError(),
    ]);

    expect(shouldShowBurstQuarantineBanner(wedding, count ?? 0)).toBe(true);
  });

  it('allows Owner and Editor to toggle settings, moderate, reply, and delete while invalidating cache tags immediately', async () => {
    state.updateTag.mockClear();
    state.activeClient = ownerClient;
    state.activeRole = 'owner';

    const settingsRes = await updateWishSettings(weddingId, {
      wishes_require_approval: true,
      wishes_token_only: true,
    });
    expect(settingsRes).toEqual({ ok: true });
    expect(state.updateTag).toHaveBeenCalledWith(cacheTags.wedding(weddingId));
    expect(state.updateTag).toHaveBeenCalledWith(
      cacheTags.weddingWishes(weddingId),
    );

    state.updateTag.mockClear();
    state.activeClient = editorClient;
    state.activeRole = 'editor';

    const approveRes = await moderateWish(weddingId, {
      wishId: pendingWishId,
      status: 'approved',
    });
    expect(approveRes).toEqual({ ok: true });
    expect(state.updateTag).toHaveBeenCalledWith(
      cacheTags.weddingWishes(weddingId),
    );

    state.updateTag.mockClear();
    const replyRes = await saveCoupleReply(weddingId, {
      wishId: pendingWishId,
      reply: 'Thank you for celebrating with us!',
    });
    expect(replyRes.ok).toBe(true);
    if (replyRes.ok) {
      expect(replyRes.coupleReply).toBe('Thank you for celebrating with us!');
      expect(replyRes.coupleRepliedAt).not.toBeNull();
    }
    expect(state.updateTag).toHaveBeenCalledWith(
      cacheTags.weddingWishes(weddingId),
    );

    const clearRes = await saveCoupleReply(weddingId, {
      wishId: pendingWishId,
      reply: '   ',
    });
    expect(clearRes).toEqual({
      ok: true,
      coupleReply: null,
      coupleRepliedAt: null,
    });

    state.updateTag.mockClear();
    const deleteRes = await deleteWish(weddingId, { wishId: approvedWishId });
    expect(deleteRes).toEqual({ ok: true });
    expect(state.updateTag).toHaveBeenCalledWith(
      cacheTags.weddingWishes(weddingId),
    );
  });

  it('denies non-member authenticated users from reading, updating, or deleting wishes under RLS', async () => {
    const { data: rows } = await outsiderClient
      .from('wishes')
      .select('id')
      .eq('wedding_id', weddingId);
    expect(rows).toEqual([]);

    const { data: updated } = await outsiderClient
      .from('wishes')
      .update({ moderation_status: 'hidden' })
      .eq('id', pendingWishId)
      .select('id');
    expect(updated).toEqual([]);

    const { data: deleted } = await outsiderClient
      .from('wishes')
      .delete()
      .eq('id', pendingWishId)
      .select('id');
    expect(deleted).toEqual([]);
  });
});
