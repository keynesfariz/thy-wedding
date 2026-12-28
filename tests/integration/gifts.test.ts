import { execFileSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Database, Json } from '@/lib/supabase/database.types';

const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});

const admin = createSupabaseAdminClient();
const weddingId = crypto.randomUUID();
const slug = 'gifts-int-' + weddingId.slice(0, 8);
const ownerEmail = `gifts-owner-${weddingId.slice(0, 8)}@example.com`;
const editorEmail = `gifts-editor-${weddingId.slice(0, 8)}@example.com`;
const outsiderEmail = `gifts-outsider-${weddingId.slice(0, 8)}@example.com`;
const password = 'TestPassword123!';

let ownerId = '';
let editorId = '';
let outsiderId = '';

async function authedClient(email: string) {
  const client = createClient<Database>(local.API_URL, local.ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

beforeAll(async () => {
  const [owner, editor, outsider] = await Promise.all([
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
  ownerId = owner.data.user!.id;
  editorId = editor.data.user!.id;
  outsiderId = outsider.data.user!.id;

  await admin.from('weddings').insert({ id: weddingId, slug }).throwOnError();
  await admin
    .from('wedding_collaborators')
    .insert([
      { wedding_id: weddingId, user_id: ownerId, role: 'owner' },
      { wedding_id: weddingId, user_id: editorId, role: 'editor' },
    ])
    .throwOnError();
});

afterAll(async () => {
  await admin.from('weddings').delete().eq('id', weddingId);
  await Promise.all([
    ownerId && admin.auth.admin.deleteUser(ownerId),
    editorId && admin.auth.admin.deleteUser(editorId),
    outsiderId && admin.auth.admin.deleteUser(outsiderId),
  ]);
});

describe('Gifts single-item RPCs integration', () => {
  it('preserves concurrent sibling edits across two editors and rejects stale writes', async () => {
    const ownerDb = await authedClient(ownerEmail);
    const editorDb = await authedClient(editorEmail);
    const outsiderDb = await authedClient(outsiderEmail);

    const account1 = {
      id: crypto.randomUUID(),
      provider: 'BCA',
      account_holder: 'Rina',
      account_number: '111111',
    };
    const account2 = {
      id: crypto.randomUUID(),
      provider: 'Mandiri',
      account_holder: 'Dimas',
      account_number: '222222',
    };
    const gift1 = {
      id: crypto.randomUUID(),
      category: 'Kitchen',
      item_name: 'Espresso Machine',
      url: 'https://shop.test/espresso',
    };
    const address = {
      recipient_name: 'Rina & Dimas',
      phone: '08123456',
      address: 'Jl. Melati 10',
    };

    // Outsider cannot write
    const blocked = await outsiderDb.rpc('save_gift_collection_item', {
      p_wedding_id: weddingId,
      p_collection: 'accounts',
      p_item_id: account1.id,
      p_expected: null,
      p_item: account1 as unknown as Json,
    });
    expect(blocked.error?.message).toContain('Wedding unavailable');

    // Owner creates account1, editor creates account2, owner saves shipping, editor adds wishlist item
    await ownerDb
      .rpc('save_gift_collection_item', {
        p_wedding_id: weddingId,
        p_collection: 'accounts',
        p_item_id: account1.id,
        p_expected: null,
        p_item: account1 as unknown as Json,
      })
      .throwOnError();

    await editorDb
      .rpc('save_gift_collection_item', {
        p_wedding_id: weddingId,
        p_collection: 'accounts',
        p_item_id: account2.id,
        p_expected: null,
        p_item: account2 as unknown as Json,
      })
      .throwOnError();

    await ownerDb
      .rpc('save_gift_field', {
        p_wedding_id: weddingId,
        p_field: 'shipping_address',
        p_expected: null,
        p_value: address as unknown as Json,
      })
      .throwOnError();

    await editorDb
      .rpc('save_gift_collection_item', {
        p_wedding_id: weddingId,
        p_collection: 'wishlist_items',
        p_item_id: gift1.id,
        p_expected: null,
        p_item: gift1 as unknown as Json,
      })
      .throwOnError();

    // Owner updates account1
    const account1Updated = { ...account1, account_number: '999999' };
    await ownerDb
      .rpc('save_gift_collection_item', {
        p_wedding_id: weddingId,
        p_collection: 'accounts',
        p_item_id: account1.id,
        p_expected: account1 as unknown as Json,
        p_item: account1Updated as unknown as Json,
      })
      .throwOnError();

    // Editor attempts stale update on account1 using old snapshot
    const stale = await editorDb.rpc('save_gift_collection_item', {
      p_wedding_id: weddingId,
      p_collection: 'accounts',
      p_item_id: account1.id,
      p_expected: account1 as unknown as Json,
      p_item: { ...account1, account_number: '000000' } as unknown as Json,
    });
    expect(stale.error?.message).toContain('Gift item changed');

    // Editor removes account2 while preserving account1Updated, shipping, and gift1
    const { data: afterRemove } = await editorDb
      .rpc('save_gift_collection_item', {
        p_wedding_id: weddingId,
        p_collection: 'accounts',
        p_item_id: account2.id,
        p_expected: account2 as unknown as Json,
        p_item: null,
      })
      .throwOnError();

    expect(afterRemove).toMatchObject({
      accounts: [account1Updated],
      shipping_address: address,
      wishlist_items: [gift1],
    });
  });
});
