// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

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

it('distinguishes preview from switching, keeps ancestry and denies publishing to Collaborators', () => {
  const v1 = {
    id: 'one',
    version_number: 1,
    parent_version_id: null,
    source: 'starter',
    summary: '',
  };
  const v3 = {
    id: 'three',
    version_number: 3,
    parent_version_id: 'one',
    source: 'manual',
    summary: '',
  };
  const studio: StudioModel = {
    weddingId: 'w',
    designId: 'd',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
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
  expect(screen.getByText('Branched from v1')).toBeDefined();
  expect(screen.getByText('Manual customization')).toBeDefined();
  for (const button of screen.getAllByRole('button', { name: 'Owner only' }))
    expect(button.hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Preview v1' }));
  expect(preview).toHaveBeenCalledWith('one');
  expect(select).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Switch to v1' }));
  expect(select).toHaveBeenCalledWith('one');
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
  };
  const v2 = {
    id: '019c0000-0000-7000-8000-000000000502',
    version_number: 2,
    parent_version_id: v1.id,
    source: 'ai',
    summary: 'Warm botanical palette',
  };
  const studio: StudioModel = {
    weddingId: null,
    designId: '019c0000-0000-7000-8000-000000000401',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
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
