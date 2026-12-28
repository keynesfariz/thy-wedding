// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';
import { expectNamedControls } from './agent-controls';

const saveManualVersionMock = vi.hoisted(() => vi.fn().mockResolvedValue(null));
const toastErrorMock = vi.hoisted(() => vi.fn());
const toastSuccessMock = vi.hoisted(() => vi.fn());

vi.mock('@/components/canvas/save', () => ({
  saveManualVersion: saveManualVersionMock,
}));
vi.mock('@/components/ui/toast', () => ({
  toast: {
    error: toastErrorMock,
    success: toastSuccessMock,
  },
}));

import { Editor } from '@/components/canvas/editor';
import { Toolbar } from '@/components/canvas/toolbar';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import { demoWedding } from '@/lib/designs/demo';
import type { StudioModel } from '@/lib/designs/studio';

function makeStudio(
  motion: StudioModel['working']['themeConfig']['motion'] = 'none',
): StudioModel {
  const working: StudioModel['working'] = {
    id: 'ver-1',
    version_number: 1,
    source: 'starter',
    summary: 'Starter',
    parent_version_id: null,
    created_at: '2026-12-01T00:00:00.000Z',
    tokens: {},
    googleFonts: [],
    rawCss: '',
    sanitizedCss: '',
    themeConfig: { ...defaultThemeConfig, motion },
  };
  return {
    designId: 'design-1',
    weddingId: 'wedding-1',
    name: 'Garden Editorial',
    credits: 3,
    starter: 3,
    wallet: 0,
    references: [],
    usage: 0,
    published: null,
    publishGate: undefined,
    working,
    versions: [working],
    wedding: demoWedding,
    baseCss: 'body{margin:0}',
    structure: {
      locale: 'en',
      sections: ['tw-hero'],
      occasionCount: 1,
      hasVideoCover: false,
      hasHeroPhoto: false,
      galleryPhotoCount: 0,
    },
    activeRun: null,
  };
}

afterEach(() => {
  cleanup();
  saveManualVersionMock.mockReset().mockResolvedValue(null);
  toastErrorMock.mockReset();
  toastSuccessMock.mockReset();
});

describe('Canvas Motion collapsible group', () => {
  it('selects motion presets via Motion group, updates preview immediately, and saves themeConfig', async () => {
    Element.prototype.checkVisibility = () => true;
    const preview = vi.fn();
    render(
      <Editor
        designId="design-1"
        version={{
          id: 'ver-1',
          tokens: {},
          googleFonts: [],
          rawCss: '',
          sanitizedCss: '',
          themeConfig: { ...defaultThemeConfig, motion: 'none' },
        }}
        structure={{
          locale: 'en',
          sections: ['tw-hero'],
          occasionCount: 1,
          hasVideoCover: false,
          hasHeroPhoto: false,
          galleryPhotoCount: 0,
        }}
        preview={preview}
        full={false}
      />,
    );

    const motionTrigger = screen.getByRole('button', { name: 'Motion' });
    fireEvent.click(motionTrigger);

    const agent = createAgent();
    expectNamedControls(agent);

    const editorial = screen.getByRole('radio', { name: /Editorial/i });
    await act(async () => {
      fireEvent.click(editorial);
    });

    expect(screen.getByText('Unsaved changes')).toBeDefined();
    expect(preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        themeConfig: expect.objectContaining({ motion: 'editorial' }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save version' }));
    await waitFor(() => {
      expect(saveManualVersionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          themeConfig: expect.objectContaining({ motion: 'editorial' }),
        }),
      );
    });
  });
});

describe('Canvas Toolbar Replay motion control', () => {
  it('disables Replay motion when disabled and triggers replay when enabled', () => {
    const onReplayMotion = vi.fn();
    const studio = makeStudio('none');
    const { rerender } = render(
      <Toolbar
        studio={studio}
        href="/preview/canvas?version=ver-1"
        selected="ver-1"
        unsaved={false}
        canReplayMotion={false}
        onReplayMotion={onReplayMotion}
        history={<button type="button">v1</button>}
      />,
    );

    const replayBtn = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Replay motion',
    });
    expect(replayBtn.disabled).toBe(true);
    fireEvent.click(replayBtn);
    expect(onReplayMotion).not.toHaveBeenCalled();

    expect(
      screen.getByRole('link', { name: 'Open Full Preview (v1)' }),
    ).toBeDefined();

    rerender(
      <Toolbar
        studio={makeStudio('editorial')}
        href="/preview/canvas?version=ver-1"
        selected="ver-1"
        unsaved
        canReplayMotion
        onReplayMotion={onReplayMotion}
        history={<button type="button">v1</button>}
      />,
    );

    expect(replayBtn.disabled).toBe(false);
    fireEvent.click(replayBtn);
    expect(onReplayMotion).toHaveBeenCalledTimes(1);

    const fullPreview = screen.getByRole('link', {
      name: 'Open Full Preview (v1 · saved)',
    });
    expect(fullPreview.getAttribute('title')).toBe(
      'Open Full Preview (v1 · saved)',
    );
  });
});
