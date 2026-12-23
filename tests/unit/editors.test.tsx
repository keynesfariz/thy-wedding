// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { Attire } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/dress';
import { Preferences } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/preferences';
import { Stories } from '@/components/content/stories';
import { Sections } from '@/components/content/sections';
import { MediaPicker } from '@/components/media-picker';
import * as client from '@/lib/media/client';
import {
  StorageProvider,
  DeleteMedia,
  useSharingImage,
} from '@/components/media-upload';
const { mockSaveContent } = vi.hoisted(() => ({
  mockSaveContent: vi.fn(),
}));
vi.mock('@/lib/content/actions', () => ({ saveContent: mockSaveContent }));
vi.mock('@/lib/wedding/actions', () => ({}));
vi.mock(
  '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/save-settings',
  () => ({}),
);
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
afterEach(cleanup);
HTMLElement.prototype.showPopover = function () {};
HTMLElement.prototype.hidePopover = function () {};
Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = function () {};
Element.prototype.checkVisibility = () => true;
Element.prototype.getClientRects = () => [] as unknown as DOMRectList;
document.elementFromPoint = () => null;
document.elementsFromPoint = () => [];
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
document.head.append(
  Object.assign(document.createElement('style'), {
    textContent: '[popover] { display: block !important }',
  }),
);
const media = { weddingId: crypto.randomUUID(), urls: {} };
async function change(ref: string, value?: string) {
  const agent = createAgent();
  const controls = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== 'more');
  expect(
    controls.filter((entry) => !entry.label).map((entry) => entry.component),
  ).toEqual([]);
  expect(controls.map((entry) => entry.label)).toContain(ref);
  await act(async () => {
    const result = await agent.act({
      steps: [
        value === undefined
          ? { ref, action: 'press' }
          : { ref, action: 'setValue', args: [value] },
      ],
    });
    expect(result).toMatchObject({ ok: true });
  });
}
it('keeps the surviving picker when an agent removes the earlier identical color', async () => {
  render(
    <Attire
      initial={{ color_palette: ['#123456', '#123456'] }}
      id={media.weddingId}
      save={vi.fn()}
      urls={{}}
    />,
  );
  const second = screen.getByLabelText('Hex color 2');
  await change('Remove color 1');
  expect(screen.getByLabelText('Hex color 1')).toBe(second);
});
it('addresses the second partner independently', async () => {
  render(
    <Stories
      media={media}
      storyTitle="Story"
      data={{
        partners: [],
        entourage: [],
        love_story_items: [],
        quote: null,
        hero_media_id: null,
        logo_media_id: null,
        og_image_media_id: null,
        logo_adapt_monochrome: false,
      }}
    />,
  );
  await change('Partner 2 full name', 'Taylor');
  expect(screen.getByDisplayValue('Taylor')).toBe(
    screen.getByLabelText('Partner 2 full name'),
  );
});
it('adds a question from the section editor', async () => {
  render(
    <Sections
      media={media}
      data={{ gallery_items: [], video_embed: null, gifts_config: {} }}
      questions={[]}
      occasions={[]}
    />,
  );
  await change('Add question');
  expect(screen.getByLabelText('Question')).toBeTruthy();
});
it('trims video URLs on save and persists Clear video immediately', async () => {
  mockSaveContent.mockReset();
  mockSaveContent.mockResolvedValue(null);
  render(
    <Sections
      media={media}
      data={{
        gallery_items: [],
        video_embed: {
          provider: 'vimeo',
          url: 'https://player.vimeo.com/video/123',
          placement: 'section',
        },
        gifts_config: {},
      }}
      questions={[]}
      occasions={[]}
    />,
  );
  await change('Video URL', '  https://vimeo.com/123/ab12cd34ef  ');
  await change('Save Video');
  expect(mockSaveContent).toHaveBeenLastCalledWith(media.weddingId, {
    video_embed: {
      provider: 'vimeo',
      url: 'https://player.vimeo.com/video/123?h=ab12cd34ef',
      placement: 'section',
    },
  });
  mockSaveContent.mockClear();
  await change('Clear video');
  expect(mockSaveContent).toHaveBeenCalledWith(media.weddingId, {
    video_embed: null,
  });
  expect((screen.getByLabelText('Video URL') as HTMLInputElement).value).toBe(
    '',
  );
});
it('clears the settings deadline', async () => {
  render(
    <Preferences
      media={media}
      locked
      zones={['UTC']}
      initial={{
        default_timezone: 'UTC',
        slug: 'test',
        locale: 'en',
        rsvp_deadline: '2030-01-02T10:10',
        opening_cover_enabled: false,
        og_image_media_id: null,
        default_max_pax: 1,
      }}
    />,
  );
  await change('Clear deadline');
  expect(
    (screen.getByLabelText('RSVP deadline') as HTMLInputElement).value,
  ).toBe('');
});
it('asks for confirmation before deleting media', async () => {
  const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(
    <DeleteMedia
      id={crypto.randomUUID()}
      weddingId={media.weddingId}
      label="logo"
    />,
  );
  const step = { ref: 'Delete logo', action: 'press' as const };
  let approve = false;
  const agent = createAgent({ allow: (step) => !step.confirm || approve });
  expect(await agent.act({ steps: [step] })).toMatchObject({ ok: false });
  expect(ask).not.toHaveBeenCalled();
  approve = true;
  expect(await agent.act({ steps: [step] })).toMatchObject({ ok: true });
  expect(ask).toHaveBeenCalledOnce();
  ask.mockRestore();
});

it('lets an agent choose an existing image from the media picker', async () => {
  const choose = vi.fn();
  const image = {
    id: crypto.randomUUID(),
    category: 'gallery',
    mime_type: 'image/png',
    label: 'gallery 1',
    url: '/photo.png',
    uses: [],
  };
  render(
    <MediaPicker
      images={[image]}
      category="hero"
      label="Upload hero photo"
      choose={choose}
      disabled={false}
    />,
  );
  await change('Choose hero photo from library');
  await change('gallery 1 Unused');
  expect(choose).toHaveBeenCalledWith(image);
});

it('follows saved preview replacements without discarding an explicit image draft', () => {
  const first = crypto.randomUUID();
  const second = crypto.randomUUID();
  const draft = crypto.randomUUID();
  const { result, rerender } = renderHook(
    (saved: string) => useSharingImage(saved),
    { initialProps: first },
  );
  rerender(second);
  expect(result.current).toMatchObject({ id: second });
  expect(result.current.changes).toEqual({});
  act(() => result.current.select(draft));
  rerender(first);
  expect(result.current.changes).toEqual({ og_image_media_id: draft });
  rerender(draft);
  expect(result.current.changes).toEqual({});
  act(() => result.current.select(null));
  expect(result.current.changes).toEqual({ og_image_media_id: null });
});

it('keeps newer summary and library choices when a dress photo finishes uploading', async () => {
  const save = vi.fn();
  const image = {
    id: crypto.randomUUID(),
    category: 'gallery',
    mime_type: 'image/png',
    label: 'gallery 2',
    url: '/other.png',
    uses: [],
  };
  const uploaded = crypto.randomUUID();
  const pending =
    Promise.withResolvers<Awaited<ReturnType<typeof client.uploadMedia>>>();
  using upload = vi
    .spyOn(client, 'uploadMedia')
    .mockReturnValueOnce(pending.promise);
  const { container } = render(
    <StorageProvider full={false} images={[image]}>
      <Attire
        initial={{ color_palette: [] }}
        id={media.weddingId}
        save={save}
        urls={{}}
      />
    </StorageProvider>,
  );
  fireEvent.change(container.querySelector('input[type=file]')!, {
    target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] },
  });
  expect(upload).toHaveBeenCalledOnce();
  await change('Summary', 'New summary');
  await change('Choose Photo For Men from library');
  await change('gallery 2 Unused');
  await act(async () =>
    pending.resolve({
      id: uploaded,
      url: '/uploaded.png',
      remaining_bytes: 100,
    }),
  );
  expect(save).toHaveBeenLastCalledWith(
    expect.objectContaining({
      value: expect.objectContaining({
        summary: 'New summary',
        women: { photo_media_ids: [uploaded] },
        men: { photo_media_ids: [image.id] },
      }),
    }),
  );
});
