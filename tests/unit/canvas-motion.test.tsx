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
import { PreviewActions } from '@/components/canvas/controls';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
afterEach(() => {
  cleanup();
  saveManualVersionMock.mockReset().mockResolvedValue(null);
  toastErrorMock.mockReset();
  toastSuccessMock.mockReset();
});

describe('Canvas Motion', () => {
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

    const presets = screen.getByRole('radiogroup', { name: 'Motion preset' });
    expect(
      Array.from(
        presets.querySelectorAll('[role=radio]'),
        (item) => item.textContent,
      ),
    ).toEqual(['Subtle', 'Editorial', 'Expressive', 'Dramatic']);
    const duration = screen.getByRole('slider', { name: 'Animation duration' });
    expect(screen.getByText(/0.80s/)).toBeDefined();
    fireEvent.change(duration, { target: { value: '450' } });
    expect(screen.getByText(/0.45s/)).toBeDefined();

    const agent = createAgent();
    expectNamedControls(agent);

    const dramatic = screen.getByRole('radio', { name: /Dramatic/i });
    await act(async () => {
      fireEvent.click(dramatic);
    });

    expect(screen.getByText('Unsaved changes')).toBeDefined();
    expect(preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        themeConfig: expect.objectContaining({
          motion: 'dramatic',
          motionDuration: 450,
        }),
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
    await waitFor(() => {
      expect(saveManualVersionMock).toHaveBeenCalledWith(
        expect.objectContaining({
          themeConfig: expect.objectContaining({
            motion: 'dramatic',
            motionDuration: 450,
          }),
        }),
      );
    });
  });
});

describe('Floating dock Replay motion control', () => {
  it('disables Replay motion when disabled and triggers replay when enabled', () => {
    const onReplayMotion = vi.fn();
    const { rerender } = render(
      <PreviewActions
        version={1}
        href="/preview/canvas?version=ver-1"
        unsaved={false}
        canReplayMotion={false}
        onReplayMotion={onReplayMotion}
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
      <PreviewActions
        version={1}
        href="/preview/canvas?version=ver-1"
        unsaved
        canReplayMotion
        onReplayMotion={onReplayMotion}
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
