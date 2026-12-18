import { existsSync } from 'node:fs';
import sharp from 'sharp';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { test as runtime } from './runtime';
import { expect } from '@playwright/test';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const uuid = () => crypto.randomUUID();
const bucket_id = 'wedding-media';
type Db = ReturnType<typeof createSupabaseAdminClient>;
export const designs = [
  'Botanical Sage',
  'Warm Champagne Celebration',
  'Midnight Navy & Gold',
  'Vintage Sepia Film',
];

async function media(db: Db, wedding_id: string, paths: string[]) {
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><g fill="none" stroke="#c29358" stroke-width="5"><circle cx="36" cy="50" r="29"/><circle cx="64" cy="50" r="29"/></g></svg>',
  );
  const photo = await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1080"><rect width="900" height="1080" fill="#efe3cf"/><circle cx="435" cy="410" r="180" fill="#d79778"/><path d="M0 920 Q470 220 900 660 V1080 H0" fill="#7a8471"/><path d="M0 580 Q440 605 900 1080 H0" fill="#394942"/></svg>',
    ),
  )
    .png()
    .toBuffer();
  const assets = [];
  for (const [category, body, mime_type, file] of [
    ['logo', svg, 'image/svg+xml', 'rings.svg'],
    ['hero', photo, 'image/png', 'sunset.png'],
  ] as const) {
    const storage_path = wedding_id + '/' + file;
    const { error } = await db.storage
      .from(bucket_id)
      .upload(storage_path, body, { contentType: mime_type });
    if (error) throw error;
    paths.push(storage_path);
    assets.push({
      id: uuid(),
      bucket_id,
      wedding_id,
      category,
      mime_type,
      storage_path,
      status: 'ready',
      size_bytes: body.length,
    });
  }
  await db.from('media_assets').insert(assets).throwOnError();
  return assets;
}

async function schedule(db: Db, wedding_id: string, invite: string) {
  const guest_id = uuid();
  const events = ['Ceremony', 'Secret dinner', 'Hidden brunch'].map(
    (title, sort_order) => ({
      id: uuid(),
      wedding_id,
      title,
      sort_order,
      start_at: '2031-04-0' + (sort_order + 1) + 'T10:00:00Z',
      visibility: sort_order ? 'invite_only' : 'public',
      venue_name: 'Garden',
      venue_lat: -6.2,
      venue_lng: 106.8,
      dress_code: sort_order
        ? { title: 'Evening attire', color_palette: [] }
        : null,
    }),
  );
  await db.from('occasions').insert(events).throwOnError();
  await db
    .from('faqs')
    .insert(
      [{ id: null, title: 'General' }, ...events].map(
        ({ id, title }, sort_order) => ({
          wedding_id,
          occasion_id: id,
          question: title + ' details?',
          answer: title + ' answer',
          sort_order,
        }),
      ),
    )
    .throwOnError();
  await db
    .from('guests')
    .insert({
      id: guest_id,
      wedding_id,
      rsvp_token: invite,
      display_name: 'Guest Ada',
    })
    .throwOnError();
  await db
    .from('guest_occasion_rsvps')
    .insert(
      events.slice(0, 2).map((event) => ({
        guest_id,
        wedding_id,
        occasion_id: event.id,
        max_pax: 2,
      })),
    )
    .throwOnError();
  await db
    .from('wishes')
    .insert({
      guest_id,
      wedding_id,
      author_name: 'Sam',
      message: 'Congratulations!',
      moderation_status: 'approved',
    })
    .throwOnError();
}

async function publish(
  db: Db,
  wedding_id: string,
  index: number,
  paths: string[],
) {
  const version = '019c0000-0000-7000-8000-00000000010' + (index + 1);
  const invite = uuid().replaceAll('-', '').slice(0, 12);
  const [logo, photo] = await media(db, wedding_id, paths);
  await schedule(db, wedding_id, invite);
  await db
    .from('wedding_features')
    .insert(
      [
        'hero',
        'occasions',
        'smart_rsvp',
        'cash_fund_registry',
        'faq',
        'photo_gallery',
        'wishes',
        'footer',
        'opening_cover',
      ].map((feature_key, sort_order) => ({
        wedding_id,
        feature_key,
        enabled: true,
        sort_order,
        is_paid_feature: true,
        billing_status: 'paid',
        show_banner: true,
      })),
    )
    .throwOnError();
  await db
    .from('weddings')
    .update({
      status: 'published',
      published_design_version_id: version,
      locale: 'en',
      opening_cover_enabled: true,
      partners: ['Ari', 'Lee'].map((nickname) => ({
        nickname,
        full_name: nickname,
        role_label: 'Partner',
      })),
      logo_media_id: index === 2 ? null : logo.id,
      logo_adapt_monochrome: index === 1,
      hero_media_id: photo.id,
      gallery_items: [{ id: uuid(), media_id: photo.id, caption: 'Sunset' }],
      default_dress_code: {
        title: 'Garden attire',
        color_palette: ['#223344'],
      },
      gifts_config: {
        accounts: [
          {
            id: uuid(),
            provider: 'BCA',
            account_holder: 'Ari',
            account_number: '12345678',
          },
        ],
        wishlist_items: [
          ['Kitchen', 'Kettle'],
          ['Travel', 'Suitcase'],
        ].map(([category, item_name]) => ({
          id: uuid(),
          category,
          item_name,
          url: 'https://example.com/gift',
        })),
      },
    })
    .eq('id', wedding_id)
    .throwOnError();
  return { version, invite };
}

export const test = runtime.extend<{
  design: number;
  invitation: {
    home: string;
    version: string;
    invite: string;
    draft: string;
    unpublished: string;
    limited: string;
  };
}>({
  design: 0,
  invitation: async ({ design, page }, runFixture) => {
    const db = createSupabaseAdminClient();
    const paths: string[] = [];
    const [id, draft, limited, unpublished] = [uuid(), uuid(), uuid(), uuid()];
    const home = '/wedding/' + id;
    await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, (route) =>
      route.fulfill({ contentType: 'text/css', body: '' }),
    );
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
          'base64',
        ),
      }),
    );
    try {
      await db
        .from('weddings')
        .insert(
          [id, draft, limited, unpublished].map((id) => ({
            id,
            slug: id,
            status: id === unpublished ? 'unpublished' : 'draft',
          })),
        )
        .throwOnError();
      const { version, invite } = await publish(db, id, design, paths);
      await db
        .from('weddings')
        .update({ status: 'published', published_design_version_id: version })
        .eq('id', limited)
        .throwOnError();
      await db
        .from('wedding_features')
        .insert(
          ['occasions', 'smart_rsvp', 'cash_fund_registry', 'faq'].map(
            (feature_key, sort_order) => ({
              wedding_id: limited,
              feature_key,
              sort_order,
              enabled: sort_order % 2 === 1,
              is_paid_feature: true,
              billing_status: sort_order % 2 ? 'unpaid' : 'paid',
            }),
          ),
        )
        .throwOnError();
      await runFixture({
        home,
        version,
        invite,
        draft: '/wedding/' + draft,
        unpublished: '/wedding/' + unpublished,
        limited: '/wedding/' + limited,
      });
    } finally {
      // Stop link prefetches before deleting their destination.
      await page.close();
      await db
        .from('weddings')
        .delete()
        .in('id', [id, draft, limited, unpublished])
        .throwOnError();
      if (paths.length)
        expect(
          (await db.storage.from(bucket_id).remove(paths)).error,
        ).toBeNull();
    }
  },
});
