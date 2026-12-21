// @vitest-environment jsdom
import { it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { History } from '@/components/canvas/history';
import type { StudioModel } from '@/lib/designs/studio';
import { demoWedding } from '@/lib/designs/demo';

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
