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
import { verifyAgentControls } from './agent-controls';
import { createAgent } from '@ui-sdk/react/agent';
import { Attire } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/events/dress';
import { Preferences } from '@/app/(saas)/(dashboard)/dashboard/weddings/[weddingId]/settings/preferences';
import { PartnersSection } from '@/components/content/partners';
import { FaqSection, VideoEmbedSection } from '@/components/content/sections';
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
const editorAgent = createAgent();
function change(ref: string, value?: string) {
  return verifyAgentControls(editorAgent, [[ref, value]]);
}
import { useState } from 'react';
import type { Dress } from '@/lib/events/schema';

function ControlledAttire({
  initial,
  id,
  save,
  urls,
}: {
  initial: Dress;
  id: string;
  save: (payload: { value: Dress | null }) => void;
  urls: Record<string, string>;
}) {
  const [draft, setDraft] = useState<Dress | null>(initial);
  return (
    <Attire
      draft={draft}
      saved={initial}
      onChange={setDraft}
      dirty={JSON.stringify(draft) !== JSON.stringify(initial)}
      onSave={() => save({ value: draft })}
      id={id}
      urls={urls}
    />
  );
}

it('keeps the surviving picker when an agent removes the earlier identical color', async () => {
  render(
    <ControlledAttire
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
  render(<PartnersSection media={media} partners={[]} />);
  const result = await editorAgent.act({
    steps: [
      {
        ref: 'Second partner full name',
        action: 'setValue',
        args: ['Taylor'],
      },
    ],
  });
  expect(result.ok, result.error?.message).toBe(true);
  expect(screen.getByDisplayValue('Taylor')).toBe(
    screen.getByLabelText('Partner (Taylor) full name'),
  );
});
it('adds a question from the section editor', async () => {
  render(
    <FaqSection weddingId={media.weddingId} questions={[]} occasions={[]} />,
  );
  await change('Add question');
  expect(screen.getByLabelText('Question')).toBeTruthy();
});
it('trims video URLs on save and persists Clear video immediately', async () => {
  mockSaveContent.mockReset();
  mockSaveContent.mockResolvedValue(null);
  render(
    <VideoEmbedSection
      weddingId={media.weddingId}
      videoEmbed={{
        provider: 'vimeo',
        url: 'https://player.vimeo.com/video/123',
        placement: 'section',
      }}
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
  const del = vi.spyOn(client, 'deleteMedia').mockResolvedValueOnce(undefined);
  render(
    <DeleteMedia
      id={crypto.randomUUID()}
      weddingId={media.weddingId}
      label="logo"
    />,
  );
  await change('Delete logo permanently');
  const step = { ref: 'Delete permanently', action: 'press' as const };
  let approve = false;
  const agent = createAgent({ allow: (step) => !step.confirm || approve });
  expect(await agent.act({ steps: [step] })).toMatchObject({ ok: false });
  expect(del).not.toHaveBeenCalled();
  approve = true;
  expect(await agent.act({ steps: [step] })).toMatchObject({ ok: true });
  expect(del).toHaveBeenCalledOnce();
  del.mockRestore();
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
  await change('Use image');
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

it('keeps newer summary and library choices when a dress photo is uploaded via the shared picker', async () => {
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
  using upload = vi.spyOn(client, 'uploadMedia').mockResolvedValueOnce({
    id: uploaded,
    url: '/uploaded.png',
    remaining_bytes: 100,
  });
  render(
    <StorageProvider full={false} images={[image]}>
      <ControlledAttire
        initial={{ color_palette: [] }}
        id={media.weddingId}
        save={save}
        urls={{}}
      />
    </StorageProvider>,
  );
  fireEvent.change(screen.getByLabelText('Summary'), {
    target: { value: 'New summary' },
  });
  await change('Add photos · For Women');
  fireEvent.click(screen.getByRole('tab', { name: 'Upload' }));
  const fileInput = document.querySelector('input[type="file"]')!;
  fireEvent.change(fileInput, {
    target: { files: [new File(['x'], 'x.png', { type: 'image/png' })] },
  });
  expect(upload).toHaveBeenCalledOnce();
  await screen.findByRole('button', { name: /x\.png/i });
  await change('Use image');
  expect(save).not.toHaveBeenCalled();

  await change('Add photos · For Men');
  await change('gallery 2 Unused');
  await change('Use image');
  expect(save).not.toHaveBeenCalled();

  await change('Save dress code');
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
