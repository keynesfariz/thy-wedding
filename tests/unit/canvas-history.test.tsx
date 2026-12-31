// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

const publishStudioVersionMock = vi.hoisted(() =>
  vi.fn().mockResolvedValue({ ok: true }),
);

vi.mock('@/app/(saas)/(admin)/admin/studio-designs/actions', () => ({
  publishStudioVersionAction: publishStudioVersionMock,
}));

import { History, Publish } from '@/components/canvas/history';
import type { StudioModel } from '@/lib/designs/studio';
import { demoWedding } from '@/lib/designs/demo';
import { defaultThemeConfig } from '@/lib/designs/theme-config';

afterEach(() => {
  cleanup();
});

it('renders text-only version rows with creation time, independent Working/Published badges, ancestry, and Wedding publish gates', () => {
  const v1 = {
    id: 'one',
    version_number: 1,
    parent_version_id: null,
    source: 'starter',
    summary: '',
    created_at: '2026-12-20T08:30:00.000Z',
  };
  const v3 = {
    id: 'three',
    version_number: 3,
    parent_version_id: 'one',
    source: 'manual',
    summary: '',
    created_at: '2026-12-21T14:45:00.000Z',
  };
  const studio: StudioModel = {
    weddingId: 'w',
    designId: 'd',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
    references: [],
    usage: 0,
    structure: {
      locale: 'en',
      sections: [],
      occasionCount: 0,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    name: 'Design',
    starter: 1,
    wallet: 2,
    credits: 3,
    published: 'one',
    publishGate: 'owner',
    versions: [v3, v1],
    working: {
      ...v3,
      rawCss: '',
      sanitizedCss: '',
      tokens: {},
      googleFonts: [],
      themeConfig: defaultThemeConfig,
    },
  };
  const select = vi.fn(),
    preview = vi.fn();
  const view = render(
    <History
      studio={studio}
      pending={false}
      select={select}
      preview={preview}
    />,
  );
  // Text-only rows: no images or iframes.
  expect(view.container.querySelectorAll('img, iframe')).toHaveLength(0);

  const items = screen.getAllByRole('listitem');
  expect(items).toHaveLength(2);
  // v3 is Working only; v1 is Published only.
  expect(within(items[0]).getByText('Working')).toBeDefined();
  expect(within(items[0]).queryByText('Published')).toBeNull();
  expect(
    items[0].querySelector(`time[dateTime="${v3.created_at}"]`)?.textContent,
  ).toBeTruthy();
  expect(within(items[1]).getByText('Published')).toBeDefined();
  expect(within(items[1]).queryByText('Working')).toBeNull();
  expect(
    items[1].querySelector(`time[dateTime="${v1.created_at}"]`)?.textContent,
  ).toBeTruthy();

  expect(screen.getByText('Branched from v1')).toBeDefined();
  expect(screen.getByText('Manual customization')).toBeDefined();
  for (const button of screen.getAllByRole('button', { name: 'Owner only' }))
    expect(button.hasAttribute('disabled')).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Preview v1' }));
  expect(preview).toHaveBeenCalledWith('one');
  expect(select).not.toHaveBeenCalled();

  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Work on this version v3',
    }).disabled,
  ).toBe(true);
  fireEvent.click(
    screen.getByRole('button', { name: 'Work on this version v1' }),
  );
  expect(select).toHaveBeenCalledWith('one');

  // Both Working and Published badges can appear independently on the same row.
  view.rerender(
    <History
      studio={{ ...studio, published: 'three', publishGate: 'payment' }}
      pending={false}
      busy
      select={select}
      preview={preview}
    />,
  );
  const updatedItems = screen.getAllByRole('listitem');
  expect(within(updatedItems[0]).getByText('Working')).toBeDefined();
  expect(within(updatedItems[0]).getByText('Published')).toBeDefined();
  // Active generation disables Work on this version.
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Work on this version v1',
    }).disabled,
  ).toBe(true);
  expect(
    screen
      .getAllByRole('link', { name: 'Pay to Publish' })[0]
      .getAttribute('href'),
  ).toBe('/dashboard/weddings/w/billing');

  view.rerender(
    <History
      studio={{ ...studio, publishGate: 'entitlement' }}
      pending={false}
      select={select}
      preview={preview}
    />,
  );
  expect(
    screen
      .getAllByRole('link', { name: 'Unlock Studio Design' })[0]
      .getAttribute('href'),
  ).toBe('/dashboard/weddings/w/billing');
  view.rerender(
    <History
      studio={{ ...studio, publishGate: 'exclusive' }}
      pending={false}
      select={select}
      preview={preview}
    />,
  );
  expect(
    screen
      .getAllByRole('link', { name: 'Pay Exclusive Upgrade' })[0]
      .getAttribute('href'),
  ).toBe('/dashboard/weddings/w/billing');
});

it('supports publishing and unpublishing Studio Design versions in Admin mode (weddingId = null)', () => {
  publishStudioVersionMock.mockClear();
  const v1 = {
    id: '019c0000-0000-7000-8000-000000000501',
    version_number: 1,
    parent_version_id: null,
    source: 'studio_seed',
    summary: 'Initial Studio Design',
    created_at: '2026-12-20T08:30:00.000Z',
  };
  const v2 = {
    id: '019c0000-0000-7000-8000-000000000502',
    version_number: 2,
    parent_version_id: v1.id,
    source: 'ai',
    summary: 'Warm botanical palette',
    created_at: '2026-12-21T10:00:00.000Z',
  };
  const studio: StudioModel = {
    weddingId: null,
    designId: '019c0000-0000-7000-8000-000000000401',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
    references: [],
    usage: 0,
    structure: {
      locale: 'en',
      sections: [],
      occasionCount: 0,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    name: 'Botanical Sage',
    starter: null,
    wallet: null,
    credits: null,
    published: v1.id,
    publishGate: undefined,
    versions: [v2, v1],
    working: {
      ...v2,
      rawCss: '',
      sanitizedCss: '',
      tokens: {},
      googleFonts: [],
      themeConfig: defaultThemeConfig,
    },
  };

  const view = render(
    <>
      <Publish studio={studio} version={v2} />
      <History
        studio={studio}
        pending={false}
        select={vi.fn()}
        preview={vi.fn()}
      />
    </>,
  );

  // Listed on v1, targeting v2 -> "Update Gallery" with explicit target v2.
  const updateButtons = screen.getAllByRole('button', {
    name: 'Update Gallery to v2',
  });
  expect(updateButtons).toHaveLength(2);
  expect(updateButtons[0]?.textContent).toBe('Update Gallery');
  fireEvent.click(updateButtons[1]);
  expect(publishStudioVersionMock).toHaveBeenCalledWith({
    designId: studio.designId,
    versionId: v2.id,
    studioPublished: true,
  });

  // Listed on v1, targeting v1 -> "Unpublish" with explicit target v1.
  fireEvent.click(screen.getByRole('button', { name: 'Unpublish v1' }));
  expect(publishStudioVersionMock).toHaveBeenCalledWith({
    designId: studio.designId,
    versionId: v1.id,
    studioPublished: false,
  });

  // Unlisted -> "Publish" with explicit target v2.
  publishStudioVersionMock.mockClear();
  view.rerender(
    <>
      <Publish studio={{ ...studio, published: null }} version={v2} />
      <History
        studio={{ ...studio, published: null }}
        pending={false}
        select={vi.fn()}
        preview={vi.fn()}
      />
    </>,
  );
  const publishButtons = screen.getAllByRole('button', { name: 'Publish v2' });
  expect(publishButtons.length).toBeGreaterThanOrEqual(1);
  fireEvent.click(publishButtons[0]);
  expect(publishStudioVersionMock).toHaveBeenCalledWith({
    designId: studio.designId,
    versionId: v2.id,
    studioPublished: true,
  });
});

it('shows a cancellable discard warning before using another version when unsaved edits exist', async () => {
  const v1 = {
    id: 'one',
    version_number: 1,
    parent_version_id: null,
    source: 'starter',
    summary: 'Initial Design',
    created_at: '2026-12-20T08:30:00.000Z',
  };
  const v2 = {
    id: 'two',
    version_number: 2,
    parent_version_id: 'one',
    source: 'manual',
    summary: 'Manual tweak',
    created_at: '2026-12-21T14:45:00.000Z',
  };
  const studio: StudioModel = {
    weddingId: 'w',
    designId: 'd',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
    references: [],
    usage: 0,
    structure: {
      locale: 'en',
      sections: [],
      occasionCount: 0,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    name: 'Design',
    starter: 1,
    wallet: 2,
    credits: 3,
    published: null,
    publishGate: undefined,
    versions: [v2, v1],
    working: {
      ...v2,
      rawCss: '',
      sanitizedCss: '',
      tokens: {},
      googleFonts: [],
      themeConfig: defaultThemeConfig,
    },
  };
  const select = vi.fn();
  render(
    <History
      studio={studio}
      pending={false}
      unsaved
      select={select}
      preview={vi.fn()}
    />,
  );

  fireEvent.click(
    screen.getByRole('button', { name: 'Work on this version v1' }),
  );
  expect(select).not.toHaveBeenCalled();

  const dialog = screen.getByRole('alertdialog', { hidden: true });
  expect(dialog.hasAttribute('data-open')).toBe(true);
  expect(
    within(dialog).getByText(
      'Switching to v1 will discard your unsaved edits on v2.',
    ),
  ).toBeDefined();

  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Cancel', hidden: true }),
  );
  expect(select).not.toHaveBeenCalled();
  expect(
    screen
      .queryByRole('alertdialog', { hidden: true })
      ?.hasAttribute('data-open'),
  ).toBeFalsy();

  fireEvent.click(
    screen.getByRole('button', { name: 'Work on this version v1' }),
  );
  const confirmDialog = screen.getByRole('alertdialog', { hidden: true });
  expect(confirmDialog.hasAttribute('data-open')).toBe(true);
  fireEvent.click(
    within(confirmDialog).getByRole('button', {
      name: 'Discard and use v1',
      hidden: true,
    }),
  );
  expect(select).toHaveBeenCalledWith('one');
  expect(
    screen
      .queryByRole('alertdialog', { hidden: true })
      ?.hasAttribute('data-open'),
  ).toBeFalsy();
});
