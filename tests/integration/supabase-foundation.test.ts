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

describe('Supabase Slice 1.3 foundation integration', () => {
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

  it('constructs typed browser and server SSR clients with default-deny RLS on sensitive tables', async () => {
    const browserClient = createSupabaseBrowserClient();
    const serverClient = await createSupabaseServerClient({
      getAll: () => [],
      setAll: () => {},
    });

    const [browserRes, serverRes] = await Promise.all([
      browserClient.from('weddings').select('id'),
      serverClient.from('weddings').select('id'),
    ]);

    expect(browserRes.error).toBeNull();
    expect(browserRes.data).toEqual([]);
    expect(serverRes.error).toBeNull();
    expect(serverRes.data).toEqual([]);
  });
});
