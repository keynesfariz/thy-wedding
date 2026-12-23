import { gallery, gifts, faqs } from '@/lib/content/schema';
import { expect, it } from 'vitest';
import { video } from '@/lib/content/video';
it('normalizes YouTube and Vimeo IDs for embedding', () => {
  for (const url of [
    'https://youtu.be/jNQXAC9IVRw?t=2',
    'https://www.youtube.com/watch?v=jNQXAC9IVRw',
    'https://youtube.com/shorts/jNQXAC9IVRw',
    'https://www.youtube.com/embed/jNQXAC9IVRw',
    'https://www.youtube-nocookie.com/embed/jNQXAC9IVRw',
    'https://youtube-nocookie.com/embed/jNQXAC9IVRw',
    '  https://youtu.be/jNQXAC9IVRw  ',
  ]) {
    expect(video.parse({ url, placement: 'hero' })).toEqual({
      provider: 'youtube',
      url: 'https://www.youtube.com/embed/jNQXAC9IVRw',
      placement: 'hero',
    });
  }
  expect(
    video.parse({ url: '  https://vimeo.com/123  ', placement: 'both' }),
  ).toEqual({
    provider: 'vimeo',
    url: 'https://player.vimeo.com/video/123',
    placement: 'both',
  });
  for (const url of [
    'https://vimeo.com/123456789/ab12cd34ef',
    'https://www.vimeo.com/123456789/ab12cd34ef/',
    'https://player.vimeo.com/video/123456789?h=ab12cd34ef',
    '  https://vimeo.com/123456789?h=ab12cd34ef  ',
  ]) {
    expect(video.parse({ url, placement: 'section' })).toEqual({
      provider: 'vimeo',
      url: 'https://player.vimeo.com/video/123456789?h=ab12cd34ef',
      placement: 'section',
    });
  }
});
it.each([
  'https://youtube.com.evil.org/watch?v=jNQXAC9IVRw',
  'https://youtube-nocookie.com.evil.org/embed/jNQXAC9IVRw',
  'not a URL',
  'javascript:alert(1)',
  'data:text/html,a',
  'https://vimeo.com/1.mp4',
  'https://vimeo.com/123/bad!hash',
  'https://vimeo.com/123/abc/extra',
  'https://player.vimeo.com/video/123?h=bad!hash',
  'https://youtube.com/watch?v=video.mp4',
  'http://youtu.be/jNQXAC9IVRw',
  'https://evil.org@vimeo.com/1',
  'https://vimeo.com:444/1',
])('rejects %s', (url) => {
  expect(video.safeParse({ url, placement: 'section' }).success).toBe(false);
});
it('validates gallery references', () => {
  const photo = {
    id: crypto.randomUUID(),
    media_id: crypto.randomUUID(),
    caption: 'Paris',
  };
  expect(gallery.parse([photo])).toEqual([photo]);
  expect(
    gallery.safeParse([photo, { ...photo, id: crypto.randomUUID() }]).success,
  ).toBe(false);
  expect(gallery.safeParse([{ ...photo, media_id: null }]).success).toBe(false);
});
it('accepts 25 gifts with secure links only', () => {
  const wishlist_items = Array.from({ length: 25 }, () => ({
    id: crypto.randomUUID(),
    category: 'Home',
    item_name: 'Bowl',
    url: 'https://shop.test/item',
  }));
  expect(gifts.parse({ wishlist_items }).wishlist_items).toEqual(
    wishlist_items,
  );
  for (const url of [
    'javascript:foo',
    'http://shop.test',
    'data:text/html,x',
    'https://foo@shop.test',
  ])
    expect(
      gifts.safeParse({ wishlist_items: [{ ...wishlist_items[0], url }] })
        .success,
    ).toBe(false);
  expect(gifts.safeParse({ accounts: [{}] }).success).toBe(false);
  expect(gifts.safeParse({ shipping_address: {} }).success).toBe(false);
});
it('enforces FAQ bounds', () => {
  const row = {
    id: crypto.randomUUID(),
    question: 'q'.repeat(300),
    answer: 'a'.repeat(2000),
    category: 'c'.repeat(80),
    occasion_id: null,
  };
  expect(faqs.parse([row])).toEqual([row]);
  for (const patch of [
    { question: '' },
    { question: row.question + 'q' },
    { answer: '' },
    { answer: row.answer + 'a' },
    { category: row.category + 'c' },
    { occasion_id: 'unknown' },
  ])
    expect(faqs.safeParse([{ ...row, ...patch }]).success).toBe(false);
});
