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
import {
  CARD_VARIANTS,
  HEADER_VARIANTS,
  HERO_VARIANTS,
  MOTIF_VARIANTS,
  NAV_VARIANTS,
} from '@/lib/designs/theme-config';
import { createAgent } from '@ui-sdk/react/agent';
import { within } from '@testing-library/react';
import { expectNamedControls, verifyAgentControls } from './agent-controls';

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
  onPaletteChange?: (value: string[]) => void,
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
      palette={onPaletteChange ? ['#545f43'] : undefined}
      onPaletteChange={onPaletteChange}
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

it.each(['Advanced CSS', 'External AI output'])(
  'debounces %s with identical diagnostics and keeps invalid CSS out of the preview',
  (label) => {
    vi.useFakeTimers();
    const preview = edit();
    openGroup('Advanced CSS & External AI');
    const paste = label === 'External AI output';
    if (paste)
      fireEvent.click(screen.getByRole('button', { name: 'Paste styles' }));
    const textarea = screen.getByLabelText(label);
    const save = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Save version',
    });
    fireEvent.input(textarea, { target: { value: 'body{color:red}' } });
    expect(save.disabled).toBe(true);
    act(() => vi.advanceTimersByTime(310));
    expect(screen.getByText(/at least ten valid/)).toBeDefined();
    expect(preview).not.toHaveBeenCalled();
    fireEvent.input(textarea, {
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
    expect(save.disabled).toBe(true);
    expect(preview).not.toHaveBeenCalled();
    fireEvent.input(textarea, {
      target: { value: starterCss + '#tw-hero{z-index:51}' },
    });
    act(() => vi.advanceTimersByTime(310));
    expect(save.disabled).toBe(paste);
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
    fireEvent.click(screen.getByRole('button', { name: 'Paste styles' }));
    fireEvent.input(screen.getByLabelText('External AI output'), {
      target: { value: starterCss },
    });
    act(() => vi.advanceTimersByTime(310));
    const apply = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Apply to preview',
    });
    expect(apply.disabled).toBe(false);
    fireEvent.click(apply);
    expect(preview.mock.lastCall?.[0]?.tokens['--tw-radius']).toBe('18px');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Save version' })
        .disabled,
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

it('renders Customize groups in Spec order with visual Layout and Decoration selectors that preview and save themeConfig', async () => {
  const preview = edit();

  const layoutBtn = screen.getByRole('button', { name: 'Layout' });
  const decorationBtn = screen.getByRole('button', { name: 'Decoration' });
  const colorsBtn = screen.getByRole('button', { name: 'Colors' });
  const typographyBtn = screen.getByRole('button', { name: 'Typography' });
  const advancedBtn = screen.getByRole('button', {
    name: 'Advanced CSS & External AI',
  });
  const saveBtn = screen.getByRole('button', { name: 'Save version' });

  const ordered = [
    layoutBtn,
    decorationBtn,
    colorsBtn,
    typographyBtn,
    advancedBtn,
    saveBtn,
  ];
  for (let i = 0; i < ordered.length - 1; i++) {
    expect(
      ordered[i].compareDocumentPosition(ordered[i + 1]) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  }

  openGroup('Layout');
  const heroGroup = screen.getByRole('radiogroup', { name: 'Hero' });
  const headerGroup = screen.getByRole('radiogroup', { name: 'Header' });
  const cardsGroup = screen.getByRole('radiogroup', { name: 'Cards' });
  const navGroup = screen.getByRole('radiogroup', { name: 'Navigation' });

  expect(within(heroGroup).getAllByRole('radio')).toHaveLength(
    HERO_VARIANTS.length,
  );
  expect(within(headerGroup).getAllByRole('radio')).toHaveLength(
    HEADER_VARIANTS.length,
  );
  expect(within(cardsGroup).getAllByRole('radio')).toHaveLength(
    CARD_VARIANTS.length,
  );
  expect(within(navGroup).getAllByRole('radio')).toHaveLength(
    NAV_VARIANTS.length,
  );

  // Each visual option includes a decorative SVG preview thumbnail.
  for (const radio of within(heroGroup).getAllByRole('radio')) {
    expect(radio.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  }

  // Default active state is marked via aria-checked.
  const splitHero = within(heroGroup).getByRole('radio', { name: 'Split' });
  expect(splitHero.getAttribute('aria-checked')).toBe('true');

  // Selecting Layout variants updates preview immediately and marks unsaved.
  const archHero = within(heroGroup).getByRole('radio', {
    name: 'Editorial Arch',
  });
  fireEvent.click(archHero);
  expect(archHero.getAttribute('aria-checked')).toBe('true');
  expect(splitHero.getAttribute('aria-checked')).toBe('false');
  expect(screen.getByText('Unsaved changes')).toBeDefined();
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining({ hero: 'editorial-arch' }),
    }),
  );

  // Keyboard arrow navigation selects the next option in Header.
  const centeredHeader = within(headerGroup).getByRole('radio', {
    name: 'Centered',
  });
  centeredHeader.focus();
  fireEvent.keyDown(centeredHeader, { key: 'ArrowRight' });
  const editorialHeader = within(headerGroup).getByRole('radio', {
    name: 'Editorial Left',
  });
  expect(editorialHeader.getAttribute('aria-checked')).toBe('true');
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining({
        hero: 'editorial-arch',
        header: 'editorial-left',
      }),
    }),
  );

  fireEvent.click(within(cardsGroup).getByRole('radio', { name: 'Framed' }));
  fireEvent.click(
    within(navGroup).getByRole('radio', { name: 'Floating Pill' }),
  );

  openGroup('Decoration');
  const motifGroup = screen.getByRole('radiogroup', { name: 'Motif' });
  expect(within(motifGroup).getAllByRole('radio')).toHaveLength(
    MOTIF_VARIANTS.length,
  );
  const batikMotif = within(motifGroup).getByRole('radio', {
    name: 'Batik Border',
  });
  fireEvent.click(batikMotif);
  expect(batikMotif.getAttribute('aria-checked')).toBe('true');
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining({
        hero: 'editorial-arch',
        header: 'editorial-left',
        cards: 'framed',
        nav: 'floating-pill',
        motif: 'batik-border',
      }),
    }),
  );

  // Expanded Typography catalog updates preview googleFonts.
  openGroup('Typography');
  fireEvent.change(screen.getByLabelText('Display font'), {
    target: { value: 'Fraunces' },
  });
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      googleFonts: ['Fraunces', 'Plus Jakarta Sans', 'Pinyon Script'],
    }),
  );

  // Every control has an accessible name.
  expectNamedControls(createAgent());

  // Save version persists the updated themeConfig.
  fireEvent.click(saveBtn);
  await waitFor(() => {
    expect(saveManualVersionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        themeConfig: {
          hero: 'editorial-arch',
          header: 'editorial-left',
          cards: 'framed',
          nav: 'floating-pill',
          motif: 'batik-border',
          motion: 'none',
        },
        googleFonts: ['Fraunces', 'Plus Jakarta Sans', 'Pinyon Script'],
      }),
    );
  });
});

it('checks external JSON before applying and keeps its settings through a CSS-only paste and save', async () => {
  vi.useFakeTimers();
  const changePalette = vi.fn();
  const preview = edit({}, '', false, changePalette);
  openGroup('Advanced CSS & External AI');
  const enter = () =>
    fireEvent.click(screen.getByRole('button', { name: 'Paste styles' }));
  const apply = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Apply to preview' });
  const fill = (value: string) => {
    fireEvent.input(screen.getByLabelText('External AI output'), {
      target: { value },
    });
    act(() => vi.advanceTimersByTime(310));
  };
  enter();
  expect(document.activeElement).toBe(
    screen.getByLabelText('External AI output'),
  );
  expectNamedControls(createAgent());
  const style = {
    tokens: { '--tw-radius': '16px', '--tw-accent': '#123456' },
    themeConfig: { hero: 'editorial-arch', motion: 'subtle' },
    googleFonts: ['Fraunces', 'Lora', 'Pinyon Script'],
    cssOverrides: starterCss + '#tw-hero{padding:45px}',
  };
  fill(JSON.stringify(style));
  expect(preview).not.toHaveBeenCalled();
  expect(apply().disabled).toBe(false);
  fireEvent.click(apply());
  expect(changePalette).toHaveBeenCalledWith(['#123456']);
  expect(screen.getByLabelText('Advanced CSS')).toHaveProperty(
    'value',
    style.cssOverrides,
  );
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining(style.themeConfig),
      googleFonts: style.googleFonts,
      sanitizedCss: expect.stringContaining('--tw-radius:16px'),
    }),
  );
  const calls = preview.mock.calls.length;
  enter();
  for (const [value, message] of [
    ['{', /valid JSON/],
    [
      JSON.stringify({ ...style, themeConfig: { hero: 'bogus' } }),
      /themeConfig.hero/,
    ],
    [
      JSON.stringify({ ...style, tokens: { '--tw-secret': 'x' } }),
      /Invalid token/,
    ],
    [JSON.stringify({ ...style, googleFonts: ['Unknown'] }), /approved fonts/],
    [starterCss + '#tw-hero{background:url(secret)}', /external resources/],
  ] as const) {
    fill(value);
    expect(screen.getByText(message)).toBeDefined();
    expect(apply().disabled).toBe(true);
    expect(preview).toHaveBeenCalledTimes(calls);
  }
  fill(starterCss);
  fireEvent.click(apply());
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining(style.themeConfig),
      googleFonts: style.googleFonts,
      sanitizedCss: expect.stringContaining('--tw-radius:16px'),
    }),
  );
  vi.useRealTimers();
  fireEvent.click(screen.getByRole('button', { name: 'Save version' }));
  await waitFor(() =>
    expect(saveManualVersionMock).toHaveBeenCalledWith(
      expect.objectContaining({
        cssOverrides: starterCss,
        themeConfig: expect.objectContaining(style.themeConfig),
        tokens: expect.objectContaining(style.tokens),
        googleFonts: style.googleFonts,
      }),
    ),
  );
});

it('copies the active style while an unapplied paste is open and restores that style on cancel', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const before = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  try {
    edit();
    openGroup('Advanced CSS & External AI');
    const button = (name: string) => screen.getByRole('button', { name });
    fireEvent.click(button('Paste styles'));
    await verifyAgentControls(createAgent(), [
      ['External AI output', 'Private text'],
    ]);
    fireEvent.click(button('Copy prompt'));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    expect(writeText.mock.calls[0][0]).not.toContain('Private text');
    fireEvent.click(button('Cancel paste'));
    expect(screen.getByLabelText('Advanced CSS')).toHaveProperty(
      'value',
      starterCss,
    );
    expect(screen.queryByText('Unsaved changes')).toBeNull();
  } finally {
    if (before) Object.defineProperty(navigator, 'clipboard', before);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});
