import { execFileSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface LocalSupabaseStatus {
  API_URL?: string;
  ANON_KEY?: string;
  PUBLISHABLE_KEY?: string;
  SERVICE_ROLE_KEY?: string;
}

function hasLocalSupabaseEnv(): boolean {
  const publicKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && publicKey && serviceKey,
  );
}

function hydrateLocalSupabaseEnv(): void {
  if (hasLocalSupabaseEnv()) {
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
    if (!process.env[key] && value) {
      process.env[key] = value;
    }
  }
}

const EXPECTED_SEEDED_CODES = [
  'base_wedding',
  'credit_pack_10',
  'credit_pack_25',
  'exclusive_design_upgrade',
  'feature_cash_fund_registry',
  'feature_love_story',
  'feature_photo_gallery',
  'feature_smart_rsvp',
  'feature_video_embed',
  'feature_wishes',
] as const;

describe('Supabase foundation & zero-PII RLS integration', () => {
  beforeAll(() => {
    hydrateLocalSupabaseEnv();
  });

  it('connects with the typed service-role client and reads all 10 seeded pricing_catalog rows', async () => {
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from('pricing_catalog')
      .select(
        'id, code, item_type, label, price_idr, credits_granted, is_active',
      )
      .order('code', { ascending: true });

    expect(error).toBeNull();
    expect(data).not.toBeNull();
    expect(data?.map((row) => row.code)).toEqual([...EXPECTED_SEEDED_CODES]);

    for (const row of data ?? []) {
      expect(row.is_active).toBe(true);
      expect(Number.isInteger(row.price_idr)).toBe(true);
      expect(row.price_idr).toBeGreaterThanOrEqual(0);
      // RFC 9562 UUIDv7 version (7) and variant (8|9|a|b) nibbles
      expect(row.id).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
      );
    }

    const creditPack10 = data?.find((row) => row.code === 'credit_pack_10');
    const creditPack25 = data?.find((row) => row.code === 'credit_pack_25');
    expect(creditPack10?.credits_granted).toBe(10);
    expect(creditPack25?.credits_granted).toBe(25);
  });

  it('provisions both wedding-media and design-references storage buckets with expected limits', async () => {
    const admin = createSupabaseAdminClient();

    const { data: buckets, error } = await admin.storage.listBuckets();

    expect(error).toBeNull();
    const byId = new Map((buckets ?? []).map((b) => [b.id, b]));

    const weddingMedia = byId.get('wedding-media');
    expect(weddingMedia).toBeDefined();
    expect(weddingMedia?.public).toBe(true);
    expect(weddingMedia?.file_size_limit).toBe(5_242_880);
    expect(weddingMedia?.allowed_mime_types).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
      'image/svg+xml',
    ]);

    const designRefs = byId.get('design-references');
    expect(designRefs).toBeDefined();
    expect(designRefs?.public).toBe(false);
    expect(designRefs?.file_size_limit).toBe(5_242_880);
    expect(designRefs?.allowed_mime_types).toEqual([
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
  });

  it('allows service-role reads from public_gallery_designs view with zero errors', async () => {
    const admin = createSupabaseAdminClient();

    const { data, error } = await admin
      .from('public_gallery_designs')
      .select(
        'design_id, design_version_id, kind, name, tier, studio_price_idr, remix_count',
      );

    expect(error).toBeNull();
    expect(Array.isArray(data)).toBe(true);
  });

  it('allows typed anon client to read active pricing_catalog rows while hiding inactive rows', async () => {
    const admin = createSupabaseAdminClient();
    const anonClient = createSupabaseBrowserClient();
    const inactiveCode = `test_inactive_${Date.now()}`;

    const { error: seedError } = await admin.from('pricing_catalog').insert({
      code: inactiveCode,
      item_type: 'feature',
      label: 'Inactive Test Item',
      price_idr: 15000,
      is_active: false,
    });
    expect(seedError).toBeNull();

    try {
      const [anonActiveRes, anonInactiveRes, adminInactiveRes] =
        await Promise.all([
          anonClient
            .from('pricing_catalog')
            .select('code, price_idr, is_active')
            .order('code', { ascending: true }),
          anonClient
            .from('pricing_catalog')
            .select('code')
            .eq('code', inactiveCode),
          admin
            .from('pricing_catalog')
            .select('code, is_active')
            .eq('code', inactiveCode)
            .single(),
        ]);

      expect(anonActiveRes.error).toBeNull();
      expect(anonActiveRes.data?.map((row) => row.code)).toEqual([
        ...EXPECTED_SEEDED_CODES,
      ]);
      expect(anonActiveRes.data?.every((row) => row.is_active === true)).toBe(
        true,
      );

      expect(anonInactiveRes.error).toBeNull();
      expect(anonInactiveRes.data).toEqual([]);

      expect(adminInactiveRes.error).toBeNull();
      expect(adminInactiveRes.data?.code).toBe(inactiveCode);
      expect(adminInactiveRes.data?.is_active).toBe(false);
    } finally {
      await admin.from('pricing_catalog').delete().eq('code', inactiveCode);
    }
  });

  it('enforces zero-PII anon isolation on sensitive tables and storage writes while service-role reads cleanly', async () => {
    const admin = createSupabaseAdminClient();
    const browserClient = createSupabaseBrowserClient();
    const serverClient = await createSupabaseServerClient({
      getAll: () => [],
      setAll: () => {},
    });

    const uniqueSuffix = Date.now().toString(36).slice(-6);
    const slug = `rls-int-${uniqueSuffix}`;
    const rsvpToken = `Tok${uniqueSuffix.padStart(9, '0')}`.slice(0, 12);

    const { data: wedding, error: weddingErr } = await admin
      .from('weddings')
      .insert({ slug, status: 'published', is_paid: true })
      .select('id, slug')
      .single();
    expect(weddingErr).toBeNull();
    expect(wedding).not.toBeNull();

    const weddingId = wedding!.id;

    try {
      const { data: guest, error: guestErr } = await admin
        .from('guests')
        .insert({
          wedding_id: weddingId,
          display_name: 'Siti Rahma',
          phone: '+628111222333',
          rsvp_token: rsvpToken,
        })
        .select('id, display_name, phone, rsvp_token')
        .single();
      expect(guestErr).toBeNull();
      expect(guest?.phone).toBe('+628111222333');

      const { error: wishErr } = await admin.from('wishes').insert({
        wedding_id: weddingId,
        guest_id: guest!.id,
        author_name: 'Siti Rahma',
        message: 'Wishing you lifelong joy!',
      });
      expect(wishErr).toBeNull();

      // service_role reads seeded PII cleanly
      const { data: adminGuests, error: adminGuestsErr } = await admin
        .from('guests')
        .select('id, display_name, phone, rsvp_token')
        .eq('wedding_id', weddingId);
      expect(adminGuestsErr).toBeNull();
      expect(adminGuests).toHaveLength(1);
      expect(adminGuests?.[0]?.rsvp_token).toBe(rsvpToken);

      // Typed anon clients receive zero rows across sensitive PII & tenant tables
      const sensitiveTables = [
        'profiles',
        'weddings',
        'wedding_collaborators',
        'wedding_invites',
        'wedding_features',
        'occasions',
        'occasion_meal_options',
        'faqs',
        'guests',
        'guest_occasion_rsvps',
        'rsvp_meal_selections',
        'wishes',
        'media_assets',
        'designs',
        'design_versions',
        'generation_runs',
        'billing_orders',
        'billing_order_items',
        'payment_histories',
        'wedding_design_entitlements',
        'ai_credit_transactions',
      ] as const;

      const anonReads = await Promise.all(
        sensitiveTables.map((table) => browserClient.from(table).select('id')),
      );

      for (const [idx, result] of anonReads.entries()) {
        expect(result.error, `anon SELECT ${sensitiveTables[idx]}`).toBeNull();
        expect(result.data, `anon SELECT ${sensitiveTables[idx]}`).toEqual([]);
      }

      // Server SSR client without session cookies also sees zero rows on PII tables
      const [serverWeddings, serverGuests, anonGalleryView] = await Promise.all(
        [
          serverClient.from('weddings').select('id'),
          serverClient.from('guests').select('id, phone, rsvp_token'),
          browserClient.from('public_gallery_designs').select('design_id'),
        ],
      );

      expect(serverWeddings.error).toBeNull();
      expect(serverWeddings.data).toEqual([]);
      expect(serverGuests.error).toBeNull();
      expect(serverGuests.data).toEqual([]);
      expect(anonGalleryView.error).not.toBeNull();

      // Anon direct INSERTs and Storage uploads are rejected by RLS
      const [anonGuestInsert, anonCatalogInsert, anonUploadPublic, anonUploadPrivate] =
        await Promise.all([
          browserClient.from('guests').insert({
            wedding_id: weddingId,
            display_name: 'Injected',
            rsvp_token: 'Injected0001',
          }),
          browserClient.from('pricing_catalog').insert({
            code: 'anon_injected',
            item_type: 'feature',
            label: 'Injected',
            price_idr: 0,
          }),
          browserClient.storage
            .from('wedding-media')
            .upload(
              `test/anon-blocked-${uniqueSuffix}.png`,
              new Uint8Array([137, 80, 78, 71]),
              { contentType: 'image/png' },
            ),
          browserClient.storage
            .from('design-references')
            .upload(
              `test/anon-blocked-${uniqueSuffix}.png`,
              new Uint8Array([137, 80, 78, 71]),
              { contentType: 'image/png' },
            ),
        ]);

      expect(anonGuestInsert.error).not.toBeNull();
      expect(anonCatalogInsert.error).not.toBeNull();
      expect(anonUploadPublic.error).not.toBeNull();
      expect(anonUploadPrivate.error).not.toBeNull();
    } finally {
      await admin.from('weddings').delete().eq('id', weddingId);
    }
  });
});
