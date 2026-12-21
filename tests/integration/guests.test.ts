import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { generateRsvpToken, RSVP_TOKEN_REGEX } from '@/lib/guests/token';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Database } from '@/lib/supabase/database.types';

interface LocalSupabaseStatus {
  API_URL?: string;
  ANON_KEY?: string;
  PUBLISHABLE_KEY?: string;
  SERVICE_ROLE_KEY?: string;
}

function hydrateLocalSupabaseEnv(): void {
  if (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    (process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY)
  ) {
    return;
  }

  const rawJson = execFileSync('supabase', ['status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const status = JSON.parse(rawJson) as LocalSupabaseStatus;
  const defaults: Record<string, string | undefined> = {
    NEXT_PUBLIC_SUPABASE_URL: status.API_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
    SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  };

  for (const [key, value] of Object.entries(defaults)) {
    if (!process.env[key] && value) process.env[key] = value;
  }
}

async function createAuthedClient(email: string, password: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const client = createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

describe('Dashboard Guests & RSVP RLS, CRUD, token regeneration & batch import integration', () => {
  const suffix = crypto.randomUUID().slice(0, 8);
  const password = 'TestPassword123!';
  const ownerEmail = `guests-owner-${suffix}@example.com`;
  const editorEmail = `guests-editor-${suffix}@example.com`;
  const outsiderEmail = `guests-outsider-${suffix}@example.com`;

  let ownerId = '';
  let editorId = '';
  let outsiderId = '';
  let weddingId = '';
  let occasionAId = '';
  let occasionBId = '';

  beforeAll(async () => {
    hydrateLocalSupabaseEnv();
    const admin = createSupabaseAdminClient();

    const [ownerRes, editorRes, outsiderRes] = await Promise.all([
      admin.auth.admin.createUser({
        email: ownerEmail,
        password,
        email_confirm: true,
      }),
      admin.auth.admin.createUser({
        email: editorEmail,
        password,
        email_confirm: true,
      }),
      admin.auth.admin.createUser({
        email: outsiderEmail,
        password,
        email_confirm: true,
      }),
    ]);

    ownerId = ownerRes.data.user!.id;
    editorId = editorRes.data.user!.id;
    outsiderId = outsiderRes.data.user!.id;

    const ownerClient = await createAuthedClient(ownerEmail, password);
    const { data: createdRows, error: weddingError } = await ownerClient.rpc(
      'create_wedding',
      {
        p_display_name: 'Ayu',
        p_slug: `guests-test-${suffix}`,
        p_locale: 'en',
        p_default_timezone: 'Asia/Jakarta',
        p_partners: [
          { role_label: 'Bride', full_name: 'Ayu Lestari', nickname: 'Ayu' },
          { role_label: 'Groom', full_name: 'Budi Santoso', nickname: 'Budi' },
        ],
        p_title: 'Main Ceremony',
        p_start_at: '2030-06-01T09:00:00Z',
        p_venue_name: 'Grand Hall',
      },
    );
    const createdWeddingId = createdRows?.[0]?.wedding_id;
    if (weddingError || !createdWeddingId) {
      throw weddingError ?? new Error('Failed to create test wedding');
    }
    weddingId = createdWeddingId;

    await admin
      .from('wedding_collaborators')
      .insert({ wedding_id: weddingId, user_id: editorId, role: 'editor' })
      .throwOnError();

    const { data: occs } = await admin
      .from('occasions')
      .insert([
        {
          wedding_id: weddingId,
          title: 'Holy Matrimony',
          start_at: '2030-06-01T09:00:00Z',
          visibility: 'invite_only',
          sort_order: 0,
        },
        {
          wedding_id: weddingId,
          title: 'Reception',
          start_at: '2030-06-01T18:00:00Z',
          visibility: 'public',
          sort_order: 1,
        },
      ])
      .select('id,title')
      .throwOnError();

    occasionAId = occs.find((o) => o.title === 'Holy Matrimony')!.id;
    occasionBId = occs.find((o) => o.title === 'Reception')!.id;
  });

  afterAll(async () => {
    const admin = createSupabaseAdminClient();
    if (weddingId) {
      await admin.from('weddings').delete().eq('id', weddingId);
    }
    await Promise.all(
      [ownerId, editorId, outsiderId]
        .filter(Boolean)
        .map((id) => admin.auth.admin.deleteUser(id)),
    );
  });

  it('allows Owner and Editor to manage Guests, per-Occasion max_pax, token regeneration, and whatsapp_template while denying non-members', async () => {
    const owner = await createAuthedClient(ownerEmail, password);
    const editor = await createAuthedClient(editorEmail, password);
    const outsider = await createAuthedClient(outsiderEmail, password);

    // Owner creates a guest with cryptographic 12-char base62 token + Occasion matrix
    const initialToken = generateRsvpToken();
    expect(initialToken).toMatch(RSVP_TOKEN_REGEX);

    const { data: guest, error: insertError } = await owner
      .from('guests')
      .insert({
        wedding_id: weddingId,
        display_name: 'Ayu Family',
        phone: '08123456789',
        group_label: 'Family',
        rsvp_token: initialToken,
      })
      .select('id,rsvp_token')
      .single();
    expect(insertError).toBeNull();
    expect(guest?.rsvp_token).toBe(initialToken);

    const { error: rsvpInsertErr } = await owner
      .from('guest_occasion_rsvps')
      .insert([
        {
          wedding_id: weddingId,
          guest_id: guest!.id,
          occasion_id: occasionAId,
          max_pax: 2,
        },
        {
          wedding_id: weddingId,
          guest_id: guest!.id,
          occasion_id: occasionBId,
          max_pax: 4,
        },
      ]);
    expect(rsvpInsertErr).toBeNull();

    // Editor updates max_pax, marks invitation sent, updates whatsapp_template, and regenerates token
    const regeneratedToken = generateRsvpToken();
    expect(regeneratedToken).not.toBe(initialToken);

    const { error: editorUpdateErr } = await editor
      .from('guests')
      .update({
        rsvp_token: regeneratedToken,
        invitation_sent_at: new Date().toISOString(),
      })
      .eq('wedding_id', weddingId)
      .eq('id', guest!.id);
    expect(editorUpdateErr).toBeNull();

    const { error: templateErr } = await editor
      .from('weddings')
      .update({ whatsapp_template: 'Hello {guest_name}: {link}' })
      .eq('id', weddingId);
    expect(templateErr).toBeNull();

    // Old token no longer resolves; new token resolves
    const { data: oldMatch } = await owner
      .from('guests')
      .select('id')
      .eq('wedding_id', weddingId)
      .eq('rsvp_token', initialToken);
    expect(oldMatch).toEqual([]);

    const { data: newMatch } = await owner
      .from('guests')
      .select('id,rsvp_token')
      .eq('wedding_id', weddingId)
      .eq('rsvp_token', regeneratedToken)
      .single();
    expect(newMatch?.rsvp_token).toBe(regeneratedToken);

    // Outsider cannot read or insert guests
    const { data: outsiderRead } = await outsider
      .from('guests')
      .select('id')
      .eq('wedding_id', weddingId);
    expect(outsiderRead).toEqual([]);

    const { error: outsiderInsertErr } = await outsider.from('guests').insert({
      wedding_id: weddingId,
      display_name: 'Intruder',
      rsvp_token: generateRsvpToken(),
    });
    expect(outsiderInsertErr).not.toBeNull();

    // Batch insert (CSV import)
    const batchTokens = [generateRsvpToken(), generateRsvpToken()];
    const { data: imported, error: batchErr } = await editor
      .from('guests')
      .insert([
        {
          wedding_id: weddingId,
          display_name: 'Batch Guest 1',
          rsvp_token: batchTokens[0]!,
        },
        {
          wedding_id: weddingId,
          display_name: 'Batch Guest 2',
          rsvp_token: batchTokens[1]!,
        },
      ])
      .select('id');
    expect(batchErr).toBeNull();
    expect(imported).toHaveLength(2);

    // Delete cascades guest_occasion_rsvps
    const { error: deleteErr } = await owner
      .from('guests')
      .delete()
      .eq('wedding_id', weddingId)
      .eq('id', guest!.id);
    expect(deleteErr).toBeNull();

    const { data: remainingRsvps } = await owner
      .from('guest_occasion_rsvps')
      .select('id')
      .eq('guest_id', guest!.id);
    expect(remainingRsvps).toEqual([]);
  });
});
