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
import { validateManualStyle } from '@/lib/designs/manual';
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

function tab(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }));
}
async function chooseFont(name: string) {
  Element.prototype.checkVisibility = () => true;
  await verifyAgentControls(createAgent(), [['Display font', name]]);
}
it('groups controls under Customize, previews edits immediately, and marks unsaved changes', async () => {
  const preview = edit();
  expect(screen.queryByText('Unsaved changes')).toBeNull();

  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '18px' },
  });
  expect(screen.getByText('Unsaved changes')).toBeDefined();
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sanitizedCss: expect.stringContaining('--tw-radius:18px'),
    }),
  );

  await chooseFont('Pinyon Script');
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      googleFonts: ['Pinyon Script', 'Plus Jakarta Sans', 'Pinyon Script'],
    }),
  );
  tab('External CSS');
  expect(screen.getByLabelText<HTMLTextAreaElement>('Advanced CSS').value).toBe(
    starterCss,
  );
});

it('debounces CSS diagnostics and keeps invalid CSS out of the preview', () => {
  vi.useFakeTimers();
  const preview = edit();
  tab('External CSS');
  const textarea = screen.getByLabelText('Advanced CSS');
  const save = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Save Version',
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
  expect(save.disabled).toBe(false);
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sanitizedCss: expect.stringContaining('z-index:40'),
    }),
  );
});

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

    fireEvent.change(screen.getByLabelText('Corner radius'), {
      target: { value: '18px' },
    });
    const style = preview.mock.lastCall?.[0]?.sanitizedCss;
    expect(style).toContain('--tw-bg:' + bg);
    if (css) expect(style).toContain('.tw-hero-grid');
    tab('External CSS');
    fireEvent.input(screen.getByLabelText('Advanced CSS'), {
      target: { value: starterCss },
    });
    act(() => vi.advanceTimersByTime(310));
    expect(preview.mock.lastCall?.[0]?.tokens['--tw-radius']).toBe('18px');
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Save Version' })
        .disabled,
    ).toBe(false);
  },
);

it('preserves unsaved edits when Save Version fails and enforces the 50-version limit', async () => {
  saveManualVersionMock.mockResolvedValueOnce(
    'Could not save this Design Version.',
  );
  edit();

  const radius = screen.getByLabelText<HTMLInputElement>('Corner radius');
  fireEvent.change(radius, { target: { value: '22px' } });
  expect(screen.getByText('Unsaved changes')).toBeDefined();

  fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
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
    screen.getByRole<HTMLButtonElement>('button', { name: 'Save Version' })
      .disabled,
  ).toBe(true);
  expect(
    screen.getByText('This Design has reached the 50-version limit.'),
  ).toBeDefined();
});

it('renders Customize groups in Spec order with visual Layout and Decoration selectors that preview and save themeConfig', async () => {
  const preview = edit();

  expect(screen.getAllByRole('heading').map((h) => h.textContent)).toEqual([
    'Layout',
    'Motif',
    'Colors',
    'Typography',
    'Motion',
  ]);
  const saveBtn = screen.getByRole('button', { name: 'Save Version' });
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

  await chooseFont('Fraunces');
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      googleFonts: ['Fraunces', 'Plus Jakarta Sans', 'Pinyon Script'],
    }),
  );

  // Every control has an accessible name.
  expectNamedControls(createAgent());

  // Save Version persists the updated themeConfig.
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
  const preview = edit();
  tab('External CSS');
  const save = () =>
    screen.getByRole<HTMLButtonElement>('button', { name: 'Save Version' });
  const fill = (value: string) => {
    fireEvent.input(screen.getByLabelText('Advanced CSS'), {
      target: { value },
    });
    act(() => vi.advanceTimersByTime(310));
  };
  expectNamedControls(createAgent());
  const style = {
    tokens: { '--tw-radius': '16px', '--tw-accent': '#123456' },
    themeConfig: { hero: 'editorial-arch', motion: 'subtle' },
    googleFonts: ['Fraunces', 'Lora', 'Pinyon Script'],
    cssOverrides: starterCss + '#tw-hero{padding:45px}',
  };
  fill(JSON.stringify(style));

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
    expect(save().disabled).toBe(true);
    expect(preview).toHaveBeenCalledTimes(calls);
  }
  fill(starterCss);
  expect(preview).toHaveBeenLastCalledWith(
    expect.objectContaining({
      themeConfig: expect.objectContaining(style.themeConfig),
      googleFonts: style.googleFonts,
      sanitizedCss: expect.stringContaining('--tw-radius:16px'),
    }),
  );
  vi.useRealTimers();
  fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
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

it('copies unsaved changes and the last valid CSS while editing invalid CSS', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const before = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  try {
    edit();
    const button = (name: string) => screen.getByRole('button', { name });
    fireEvent.change(screen.getByLabelText('Corner radius'), {
      target: { value: '43px' },
    });
    tab('External CSS');
    await verifyAgentControls(createAgent(), [
      ['Advanced CSS', 'Private text'],
    ]);
    await screen.findByText(/last valid CSS/);
    fireEvent.click(button('Copy prompt'));
    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    const prompt = writeText.mock.calls[0][0];
    expect(prompt).not.toContain('Private text');
    expect(prompt).toContain('43px');
    expect(prompt).toContain('padding-block:clamp');
    expect(screen.getByLabelText('Advanced CSS')).toHaveProperty(
      'value',
      'Private text',
    );
  } finally {
    if (before) Object.defineProperty(navigator, 'clipboard', before);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

it('keeps structured changes live while CSS is pending or invalid', async () => {
  vi.useFakeTimers();
  const preview = edit();
  tab('External CSS');
  const css = screen.getByLabelText('Advanced CSS');
  fireEvent.input(css, {
    target: { value: starterCss + '#tw-hero{padding:19px}' },
  });
  act(() => vi.advanceTimersByTime(310));
  fireEvent.input(css, { target: { value: '#tw-hero{' } });
  tab('Customize');
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '24px' },
  });
  expect(preview.mock.lastCall?.[0].sanitizedCss).toContain('--tw-radius:24px');
  act(() => vi.advanceTimersByTime(310));
  expect(screen.getByText(/last valid CSS/)).toBeDefined();
  vi.useRealTimers();
  fireEvent.click(screen.getByRole('radio', { name: 'Editorial Arch' }));

  await chooseFont('Fraunces');
  expect(preview.mock.lastCall?.[0]).toMatchObject({
    themeConfig: { hero: 'editorial-arch' },
    sanitizedCss: expect.stringContaining('padding:19px'),
    googleFonts: ['Fraunces', 'Plus Jakarta Sans', 'Pinyon Script'],
  });
  expect(screen.getByRole('button', { name: 'Save Version' })).toHaveProperty(
    'disabled',
    true,
  );
});

it('imports root tokens and overrides in the same CSS field and keeps later manual changes', () => {
  vi.useFakeTimers();
  const preview = edit();
  tab('External CSS');
  expect(screen.queryByRole('button', { name: 'Paste styles' })).toBeNull();
  const css = screen.getByLabelText('Advanced CSS');
  fireEvent.input(css, {
    target: {
      value:
        ':root { --tw-font-display: "Fraunces", serif; --tw-accent:#112244; --tw-radius:31px; color:var(--tw-ink); }' +
        starterCss +
        '#tw-hero{padding:33px}',
    },
  });
  act(() => vi.advanceTimersByTime(310));
  tab('Customize');
  expect(screen.getByLabelText('Corner radius')).toHaveProperty(
    'value',
    '31px',
  );
  expect(css).toHaveProperty(
    'value',
    expect.stringContaining('color:var(--tw-ink)'),
  );
  expect(preview.mock.lastCall?.[0]).toMatchObject({
    tokens: { '--tw-accent': '#112244', '--tw-font-display': 'Fraunces' },
    sanitizedCss: expect.stringContaining('padding:33px'),
  });
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '5px' },
  });
  expect(preview.mock.lastCall?.[0].sanitizedCss).toContain('--tw-radius:5px');
});

it('keeps a saved safe stylesheet live when the loaded source fails validation', () => {
  const preview = vi.fn();
  render(
    <Editor
      designId="design"
      full={false}
      preview={preview}
      structure={{
        locale: 'en',
        sections: [],
        occasionCount: 0,
        hasHeroPhoto: false,
        hasVideoCover: false,
        galleryPhotoCount: 0,
      }}
      version={{
        id: 'old',
        rawCss: '#tw-hero{',
        sanitizedCss:
          '.tw-invitation-root{--tw-radius:12px}.tw-invitation-root #tw-hero{padding:37px}.tw-invitation-root .tw-section-header{text-align:right!important}',
        tokens: {},
        googleFonts: [],
      }}
    />,
  );
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '23px' },
  });
  const css = preview.mock.lastCall?.[0].sanitizedCss;
  expect(css).toContain('--tw-radius:23px');
  expect(css).toContain('padding:37px');
  fireEvent.click(screen.getByRole('radio', { name: 'Editorial Left' }));
  expect(preview.mock.lastCall?.[0].sanitizedCss).not.toContain(
    'text-align:right',
  );
  expect(screen.getByRole('button', { name: 'Save Version' })).toHaveProperty(
    'disabled',
    true,
  );
});

it('persists the same edited styles it previews while preserving unrelated overrides', async () => {
  const preview = edit(
    {},
    starterCss +
      '.tw-section-rule{width:27px!important}.tw-couple-names,.tw-footer-names{font-family:serif!important}.tw-section-header{text-align:right!important;color:red!important}.tw-section-header[data-page="home page"]{text-align:left!important}.tw-section-title:not(.tw-section-header){text-align:right!important}',
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Editorial Left' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Centered' }));
  await chooseFont('Fraunces');
  fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
  await waitFor(() => expect(saveManualVersionMock).toHaveBeenCalledOnce());
  const saved = saveManualVersionMock.mock.calls[0][0];
  const css = preview.mock.calls.at(-1)?.[0].sanitizedCss;
  expect(css).toContain('.tw-section-rule{width:27px!important}');
  expect(css).toContain('.tw-footer-names{font-family:serif!important}');
  expect(css).toContain('color:red!important');
  expect(css).toContain(
    '.tw-section-title:not(.tw-section-header){text-align:right!important}',
  );
  expect(css).not.toContain('.tw-section-header{text-align:right');
  expect(saved.cssOverrides).not.toContain('text-align:left');
  expect(saved.cssOverrides).not.toMatch(
    /couple-names[^{]*\{font-family:serif/,
  );
});

it('limits generic and indirect CSS overrides to preserve manual heading styles and unrelated body styling', async () => {
  const preview = edit(
    {},
    starterCss +
      'h2,p{font-family:serif!important;color:tomato}section :is(h2,p){font-family:monospace!important}*{font-family:cursive!important}section div{text-align:right!important;color:teal}',
  );
  fireEvent.click(screen.getByRole('radio', { name: 'Centered' }));
  await chooseFont('Fraunces');
  fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
  await waitFor(() => expect(saveManualVersionMock).toHaveBeenCalledOnce());
  const style = document.createElement('style');
  const root = document.createElement('div');
  root.className = 'tw-invitation-root';
  root.innerHTML =
    '<section><div class="tw-section-header"><h2 class="tw-section-title">Heading</h2></div><div class="tw-story-card">Card</div><p>Body</p></section>';
  document.body.append(root);
  document.head.append(style);
  try {
    const saved = validateManualStyle(saveManualVersionMock.mock.calls[0][0]);
    if (!saved.ok) throw Error(saved.message);
    for (const css of [
      preview.mock.lastCall?.[0].sanitizedCss,
      saved.sanitizedCss,
    ]) {
      style.textContent = css;
      const header = getComputedStyle(
        root.querySelector('.tw-section-header')!,
      );
      expect(header.textAlign).not.toBe('right');
      expect(header.color).toBe('rgb(0, 128, 128)');
      expect(
        getComputedStyle(root.querySelector('.tw-story-card')!).textAlign,
      ).toBe('right');
      const heading = getComputedStyle(root.querySelector('h2')!);
      expect(heading.fontFamily).toContain('Fraunces');
      expect(heading.color).toBe('rgb(255, 99, 71)');
      expect(getComputedStyle(root.querySelector('p')!).fontFamily).toBe(
        'monospace',
      );
    }
  } finally {
    style.remove();
    root.remove();
  }
});
