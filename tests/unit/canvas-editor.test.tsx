// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { afterEach, it, expect, vi } from 'vitest';
import {
  act,
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';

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
import { starterCss } from '@/lib/designs/starter';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  saveManualVersionMock.mockReset().mockResolvedValue(null);
  toastErrorMock.mockReset();
  toastSuccessMock.mockReset();
});

function edit(
  tokens: Record<string, string> = {},
  sanitizedCss = '',
  full = false,
) {
  const preview = vi.fn();
  render(
    <Editor
      designId="d"
      version={{
        id: 'v',
        tokens,
        googleFonts: [],
        rawCss: '',
        sanitizedCss,
      }}
      structure={{
        locale: 'en',
        sections: ['tw-hero'],
        occasionCount: 2,
        hasVideoCover: false,
        hasHeroPhoto: false,
        galleryPhotoCount: 0,
      }}
      preview={preview}
      full={full}
    />,
  );
  return preview;
}

function openGroup(name: string) {
  const trigger = screen.getByRole('button', { name });
  if (trigger.getAttribute('aria-expanded') !== 'true') {
    fireEvent.click(trigger);
  }
}

it('groups controls under Customize, previews edits immediately, and marks unsaved changes', () => {
  const preview = edit();
  expect(screen.queryByText('Unsaved changes')).toBeNull();
  openGroup('Colors');
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '18px' },
  });
  expect(screen.getByText('Unsaved changes')).toBeDefined();
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sanitizedCss: expect.stringContaining('--tw-radius:18px'),
    }),
  );
  openGroup('Typography');
  fireEvent.change(screen.getByLabelText('Display font'), {
    target: { value: 'Pinyon Script' },
  });
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      googleFonts: ['Pinyon Script', 'Plus Jakarta Sans', 'Pinyon Script'],
    }),
  );
  openGroup('Advanced CSS & External AI');
  expect(screen.getByLabelText<HTMLTextAreaElement>('Advanced CSS').value).toBe(
    starterCss,
  );
});

it.each(['Advanced CSS', 'External AI CSS'])(
  'debounces %s with identical diagnostics and keeps invalid CSS out of the preview',
  (label) => {
    vi.useFakeTimers();
    const preview = edit();
    openGroup('Advanced CSS & External AI');
    const paste = label === 'External AI CSS';
    if (paste)
      fireEvent.click(
        screen.getByRole('button', { name: 'BYO-AI Paste-Back' }),
      );
    const textarea = screen.getByLabelText(label);
    const save = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Save version',
    });
    fireEvent.change(textarea, { target: { value: 'body{color:red}' } });
    expect(save.disabled).toBe(true);
    act(() => vi.advanceTimersByTime(310));
    expect(screen.getByText(/at least ten valid/)).toBeDefined();
    expect(preview).not.toHaveBeenCalled();
    fireEvent.change(textarea, {
      target: {
        value:
          starterCss + '#tw-hero{z-index:51;position:fixed;background:url(a)}',
      },
    });
    act(() => vi.advanceTimersByTime(250));
    expect(screen.queryByText(/Clamped/)).toBeNull();
    act(() => vi.advanceTimersByTime(60));
    expect(screen.getByText('Clamped z-index to 40.')).toBeDefined();
    expect(
      screen.getAllByText('Removed an invalid or unsafe declaration.'),
    ).toHaveLength(1);
    expect(save.disabled).toBe(false);
    if (paste) {
      expect(preview).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Apply to preview' }));
    }
    expect(preview).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sanitizedCss: expect.stringContaining('z-index:40'),
      }),
    );
  },
);

it.each<{
  name: string;
  tokens: Record<string, string>;
  css: string;
  bg: string;
}>([
  {
    name: 'blank',
    tokens: { background: '#ffffff', foreground: '#222222' },
    css: '',
    bg: '#ffffff',
  },
  {
    name: 'Botanical Sage',
    tokens: {
      '--tw-logo-color': '#4a5d4e',
      '--tw-background-color': '#f4f7f4',
      '--tw-color': '#243026',
      '--tw-font-family': "'Plus Jakarta Sans', sans-serif",
    },
    css: readFileSync('supabase/studio.sql', 'utf8').split('$css$')[1],
    bg: '#f4f7f4',
  },
])(
  'edits a $name onboarding Design and accepts paste-back before any generation',
  ({ tokens, css, bg }) => {
    vi.useFakeTimers();
    const preview = edit(tokens, css);
    openGroup('Colors');
    fireEvent.change(screen.getByLabelText('Corner radius'), {
      target: { value: '18px' },
    });
    const style = preview.mock.lastCall?.[0]?.sanitizedCss;
    expect(style).toContain('--tw-bg:' + bg);
    if (css) expect(style).toContain('.tw-hero-grid');
    openGroup('Advanced CSS & External AI');
    fireEvent.click(screen.getByRole('button', { name: 'BYO-AI Paste-Back' }));
    fireEvent.change(screen.getByLabelText('External AI CSS'), {
      target: { value: starterCss },
    });
    act(() => vi.advanceTimersByTime(310));
    for (const name of ['Apply to preview', 'Save version'])
      expect(
        screen.getByRole<HTMLButtonElement>('button', { name }).disabled,
      ).toBe(false);
  },
);

it('preserves unsaved edits when Save version fails and enforces the 50-version limit', async () => {
  saveManualVersionMock.mockResolvedValueOnce(
    'Could not save this Design Version.',
  );
  edit();
  openGroup('Colors');
  const radius = screen.getByLabelText<HTMLInputElement>('Corner radius');
  fireEvent.change(radius, { target: { value: '22px' } });
  expect(screen.getByText('Unsaved changes')).toBeDefined();

  fireEvent.click(screen.getByRole('button', { name: 'Save version' }));
  await waitFor(() => {
    expect(toastErrorMock).toHaveBeenCalledWith(
      'Could not save this Design Version.',
    );
  });
  expect(radius.value).toBe('22px');
  expect(screen.getByText('Unsaved changes')).toBeDefined();

  cleanup();
  edit({}, '', true);
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Save version' })
      .disabled,
  ).toBe(true);
  expect(
    screen.getByText('This Design has reached the 50-version limit.'),
  ).toBeDefined();
});
