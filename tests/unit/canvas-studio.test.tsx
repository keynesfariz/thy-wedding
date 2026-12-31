// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { createAgent } from '@ui-sdk/react/agent';

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  saveManualVersion: vi.fn().mockResolvedValue(null),
  switchVersion: vi.fn().mockResolvedValue(null),
  previewVersion: vi.fn().mockResolvedValue(null),
  frameProps: [] as Array<{
    page: string;
    demo: boolean;
    style: {
      sanitizedCss: string;
      googleFonts: string[];
      themeConfig?: Record<string, string>;
    };
  }>,
  generate: vi.fn(),
  generationBusy: false,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('@/components/canvas/save', () => ({
  saveManualVersion: mocks.saveManualVersion,
}));
vi.mock('@/components/canvas/actions', () => ({
  switchVersion: mocks.switchVersion,
  previewVersion: mocks.previewVersion,
  publishVersion: vi.fn().mockResolvedValue(null),
}));
vi.mock('@/components/canvas/generate', () => ({
  useGeneration: () => ({
    message: mocks.generationBusy ? '2 of 3 · Creating your design' : '',
    progress: mocks.generationBusy ? 50 : null,
    busy: mocks.generationBusy,
    generate: mocks.generate,
  }),
}));
vi.mock('@/components/canvas/frame', () => ({
  CanvasFrame: (props: {
    page: string;
    demo: boolean;
    style: {
      sanitizedCss: string;
      googleFonts: string[];
      themeConfig?: Record<string, string>;
    };
  }) => {
    mocks.frameProps.push(props);
    return (
      <div
        data-testid="canvas-frame"
        data-page={props.page}
        data-demo={String(props.demo)}
        data-css={props.style.sanitizedCss}
        data-theme={JSON.stringify(props.style.themeConfig ?? null)}
      />
    );
  },
}));

import { Studio } from '@/components/canvas/studio';
import { demoWedding } from '@/lib/designs/demo';
import { defaultThemeConfig } from '@/lib/designs/theme-config';
import type { StudioModel } from '@/lib/designs/studio';
import { expectNamedControls } from './agent-controls';

let isWide = true;
const listeners = new Set<() => void>();

function setDesktop(wide: boolean) {
  isWide = wide;
  act(() => {
    for (const listener of listeners) listener();
  });
}

beforeEach(() => {
  isWide = true;
  listeners.clear();
  mocks.frameProps.length = 0;
  mocks.generate.mockReset();
  mocks.generationBusy = false;
  mocks.switchVersion.mockReset().mockResolvedValue(null);
  mocks.previewVersion.mockReset().mockResolvedValue(null);
  mocks.saveManualVersion.mockReset().mockResolvedValue(null);
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      get matches() {
        return query === '(min-width: 1024px)' ? isWide : false;
      },
      media: query,
      addEventListener: (_event: string, cb: () => void) => listeners.add(cb),
      removeEventListener: (_event: string, cb: () => void) =>
        listeners.delete(cb),
    })),
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function makeStudio(overrides: Record<string, unknown> = {}): StudioModel {
  const v1 = {
    id: '019c0000-0000-7000-8000-000000000001',
    version_number: 1,
    parent_version_id: null,
    source: 'starter',
    summary: 'Initial Design',
    created_at: '2026-12-20T08:30:00.000Z',
  };
  const v2 = {
    id: '019c0000-0000-7000-8000-000000000002',
    version_number: 2,
    parent_version_id: v1.id,
    source: 'manual',
    summary: 'Manual tweak',
    created_at: '2026-12-21T14:45:00.000Z',
  };
  return {
    weddingId: '019c0000-0000-7000-8000-000000000100',
    designId: '019c0000-0000-7000-8000-000000000200',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
    references: [],
    usage: 4,
    structure: {
      locale: 'en',
      sections: ['tw-hero'],
      occasionCount: 2,
      hasHeroPhoto: false,
      hasVideoCover: false,
      galleryPhotoCount: 0,
    },
    name: 'Garden Editorial',
    starter: 1,
    wallet: 2,
    credits: 3,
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
    ...overrides,
  } as StudioModel;
}

it('combines prompting and manual customization in one resizable panel and routes Palette to Colors', async () => {
  render(<Studio studio={makeStudio()} />);

  expect(screen.queryAllByRole('tab')).toHaveLength(0);
  expect(
    screen.getByRole('separator', { name: 'Resize controls' }),
  ).toBeDefined();

  // Collapse Colors first, then verify Palette shortcut opens & focuses it.
  const colorsTrigger = screen.getByRole('button', { name: 'Colors' });
  if (colorsTrigger.getAttribute('aria-expanded') === 'true') {
    fireEvent.click(colorsTrigger);
  }
  expect(colorsTrigger.getAttribute('aria-expanded')).toBe('false');

  fireEvent.click(screen.getByRole('button', { name: /^Palette/ }));
  expect(colorsTrigger.getAttribute('aria-expanded')).toBe('true');

  const aiDecides = screen.getByLabelText('Let AI decide');
  await waitFor(() => {
    expect(document.activeElement).toBe(aiDecides);
  });

  // Choosing a custom palette in Colors feeds Generate in Composer.
  fireEvent.click(aiDecides);
  fireEvent.click(screen.getByRole('button', { name: 'Add color' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Generate (1 AI Credit)' }),
  );
  expect(mocks.generate).toHaveBeenCalledWith(
    expect.objectContaining({
      palette: ['#545f43', '#faf7f1'],
    }),
  );

  // Manual edits update the preview immediately and mark unsaved changes.
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '20px' },
  });
  await waitFor(() => {
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-radius:20px');
  });
  expect(screen.getAllByText('Unsaved changes').length).toBeGreaterThan(0);

  // Single History trigger in Toolbar replaces both the Working version dropdown and panel History section.
  expect(screen.queryByLabelText('Working version')).toBeNull();
  expect(screen.queryByRole('button', { name: 'History' })).toBeNull();
  const historyTrigger = screen.getByRole('button', {
    name: 'History · v2 · manual',
  });
  fireEvent.click(historyTrigger);
  const sheet = screen.getByRole('dialog', { hidden: true });
  expect(sheet.getAttribute('data-side')).toBe('right');
  expect(
    within(sheet).getByRole('button', { name: 'Preview v1', hidden: true }),
  ).toBeDefined();
});

it('opens History Sheet, previews without losing unsaved edits, guards Use version with discard dialog, and blocks switching while generating', async () => {
  mocks.previewVersion.mockResolvedValue({
    id: '019c0000-0000-7000-8000-000000000001',
    version_number: 1,
    sanitizedCss: '.tw-invitation-root{--tw-accent:#112233}',
    googleFonts: [],
  });
  const studio = makeStudio();
  const view = render(<Studio studio={studio} />);

  // Make an unsaved edit first.
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '22px' },
  });
  await waitFor(() => {
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-radius:22px');
  });

  // Open History Sheet from the single Toolbar trigger.
  const trigger = screen.getByRole('button', { name: 'History · v2 · manual' });
  fireEvent.click(trigger);
  const sheet = screen.getByRole('dialog', { hidden: true });
  expect(sheet.hasAttribute('data-open')).toBe(true);
  expect(sheet.className).toContain('data-[side=right]:w-full');

  // Preview v1 temporarily without losing unsaved edits.
  fireEvent.click(
    within(sheet).getByRole('button', { name: 'Preview v1', hidden: true }),
  );
  await waitFor(() => {
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-accent:#112233');
  });
  // Returning restores unsaved edits cleanly.
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Previewing v1 · Return to working version',
    }),
  );
  expect(screen.getByTestId('canvas-frame').getAttribute('data-css')).toContain(
    '--tw-radius:22px',
  );
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '22px',
  );
  expect(screen.getAllByText('Unsaved changes').length).toBeGreaterThan(0);

  // Use version shows a cancellable discard warning when unsaved edits exist.
  fireEvent.click(trigger);
  const openSheet = screen.getByRole('dialog', { hidden: true });
  fireEvent.click(
    within(openSheet).getByRole('button', { name: 'Use v1', hidden: true }),
  );
  expect(mocks.switchVersion).not.toHaveBeenCalled();

  const alert = screen.getByRole('alertdialog', { hidden: true });
  expect(alert.hasAttribute('data-open')).toBe(true);
  fireEvent.click(
    within(alert).getByRole('button', { name: 'Cancel', hidden: true }),
  );
  expect(mocks.switchVersion).not.toHaveBeenCalled();
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '22px',
  );

  // Confirming discard switches version.
  fireEvent.click(
    within(openSheet).getByRole('button', { name: 'Use v1', hidden: true }),
  );
  const confirmAlert = screen.getByRole('alertdialog', { hidden: true });
  fireEvent.click(
    within(confirmAlert).getByRole('button', {
      name: 'Discard and use v1',
      hidden: true,
    }),
  );
  await waitFor(() => {
    expect(mocks.switchVersion).toHaveBeenCalledWith({
      weddingId: studio.weddingId,
      designId: studio.designId,
      versionId: studio.versions[1].id,
    });
  });

  // Active generation disables Use version.
  mocks.generationBusy = true;
  view.rerender(<Studio studio={studio} />);
  fireEvent.click(
    screen.getByRole('button', { name: 'History · v2 · manual' }),
  );
  const busySheet = screen.getByRole('dialog', { hidden: true });
  expect(
    within(busySheet).getByRole<HTMLButtonElement>('button', {
      name: 'Use v1',
      hidden: true,
    }).disabled,
  ).toBe(true);
});

it('preserves active inputs, selections, and preview across mobile drawer dismissal and viewport resizing', async () => {
  render(<Studio studio={makeStudio()} />);

  fireEvent.change(screen.getByLabelText('Creative prompt'), {
    target: { value: 'Candlelit courtyard' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'editorial' }));
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '16px' },
  });
  await waitFor(() => {
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-radius:16px');
  });

  // Resize from desktop to mobile.
  setDesktop(false);
  expect(screen.getByTestId('canvas-frame').getAttribute('data-css')).toContain(
    '--tw-radius:16px',
  );

  const editTrigger = screen.getByRole('button', { name: 'Edit Design' });
  fireEvent.click(editTrigger);
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  expect(
    screen
      .getByRole('button', { name: 'editorial' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '16px',
  );

  // Dismiss mobile drawer and reopen it.
  fireEvent.click(screen.getByRole('button', { name: 'Close controls' }));
  fireEvent.click(editTrigger);
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '16px',
  );

  // Resize back to desktop.
  setDesktop(true);
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '16px',
  );
  expect(screen.getByTestId('canvas-frame').getAttribute('data-css')).toContain(
    '--tw-radius:16px',
  );
});

it('keeps manual editing free at zero balance and preserves Studio demo-only controls', () => {
  render(<Studio studio={makeStudio({ credits: 0 })} />);
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Generate (1 AI Credit)',
    }).disabled,
  ).toBe(true);
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Save version' })
      .disabled,
  ).toBe(false);

  cleanup();
  render(
    <Studio
      studio={makeStudio({
        weddingId: null,
        credits: null,
        starter: null,
        wallet: null,
      })}
    />,
  );
  const myWedding = screen.getByRole<HTMLButtonElement>('button', {
    name: 'My Wedding',
  });
  expect(myWedding.getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByTestId('canvas-frame').getAttribute('data-demo')).toBe(
    'true',
  );
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Generate (0 AI Credits)',
    }).disabled,
  ).toBe(false);
});

it('exposes accessible names for all interactive controls in the unified Canvas and History Sheet', async () => {
  render(<Studio studio={makeStudio()} />);
  const agent = createAgent();
  expectNamedControls(agent);

  const trigger = screen.getByRole('button', { name: 'History · v2 · manual' });
  fireEvent.click(trigger);
  expectNamedControls(agent);

  const sheet = screen.getByRole('dialog', { hidden: true });
  fireEvent.click(
    within(sheet).getByRole('button', { name: 'Close', hidden: true }),
  );
  await waitFor(() => {
    expect(document.activeElement).toBe(trigger);
  });
});

it('streams visual Layout and Decoration theme changes into CanvasFrame and saves them for free', async () => {
  render(<Studio studio={makeStudio({ credits: 0 })} />);

  fireEvent.click(screen.getByRole('button', { name: 'Layout' }));
  const heroGroup = screen.getByRole('radiogroup', { name: 'Hero' });
  fireEvent.click(within(heroGroup).getByRole('radio', { name: 'Full Bleed' }));

  fireEvent.click(screen.getByRole('button', { name: 'Decoration' }));
  const motifGroup = screen.getByRole('radiogroup', { name: 'Motif' });
  fireEvent.click(
    within(motifGroup).getByRole('radio', { name: 'Botanical Line' }),
  );

  await waitFor(() => {
    const theme = JSON.parse(
      screen.getByTestId('canvas-frame').getAttribute('data-theme') ?? '{}',
    );
    expect(theme).toMatchObject({
      hero: 'full-bleed',
      motif: 'botanical-line',
    });
  });

  expect(screen.getAllByText('Unsaved changes').length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole('button', { name: 'Save version' }));
  await waitFor(() => {
    expect(mocks.saveManualVersion).toHaveBeenCalledWith(
      expect.objectContaining({
        themeConfig: expect.objectContaining({
          hero: 'full-bleed',
          motif: 'botanical-line',
        }),
      }),
    );
  });
});

it('keeps generation palette independent of manual Colors and preview', async () => {
  render(<Studio studio={makeStudio()} />);

  fireEvent.click(screen.getByLabelText('Let AI decide'));
  const color1 = screen.getByRole('textbox', { name: 'Color 1' });
  fireEvent.change(color1, { target: { value: '#862344' } });
  fireEvent.keyDown(color1, { key: 'Enter' });

  fireEvent.click(screen.getByRole('button', { name: 'Add color' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove color' }));
  expect(screen.queryByText('Unsaved changes')).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Accent' })).toHaveProperty(
    'value',
    '#545f43',
  );
  const accent = screen.getByRole('textbox', { name: 'Accent' });
  fireEvent.change(accent, { target: { value: '#216135' } });
  fireEvent.keyDown(accent, { key: 'Enter' });
  await waitFor(() => {
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Color 1' }).value,
    ).toBe('#862344');
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-accent:#216135');
  });

  fireEvent.click(
    screen.getByRole('button', { name: 'Generate (1 AI Credit)' }),
  );
  expect(mocks.generate).toHaveBeenCalledWith(
    expect.objectContaining({
      palette: ['#862344'],
    }),
  );
});

it('keeps up to three references selected across workspace changes and detaches without deleting', () => {
  Element.prototype.checkVisibility = () => true;
  const studio = makeStudio({
    references: ['first', 'second', 'third', 'fourth'],
  });
  const { rerender } = render(<Studio studio={studio} />);
  const button = (name: string) =>
    screen.getByRole<HTMLButtonElement>('button', { name });
  fireEvent.click(button('References'));
  expect(expectNamedControls(createAgent())).toContain('Select reference 1');
  for (const i of [1, 2, 3]) fireEvent.click(button('Select reference ' + i));
  expect(button('Select reference 4').disabled).toBe(true);
  expect(screen.queryByRole('button', { name: 'Add reference' })).toBeNull();
  fireEvent.click(button('Detach reference 2'));
  expect(button('Select reference 2').disabled).toBe(false);
  fireEvent.click(button('Select reference 4'));
  fireEvent.click(button('Generate (1 AI Credit)'));
  expect(mocks.generate).toHaveBeenCalledWith(
    expect.objectContaining({ referenceIds: ['first', 'third', 'fourth'] }),
  );
  mocks.generationBusy = true;
  rerender(<Studio studio={studio} />);
  expect(button('Detach reference 1').disabled).toBe(true);
  expect(button('Delete reference 2').disabled).toBe(true);
  mocks.generationBusy = false;
  rerender(
    <Studio
      studio={{ ...studio, references: ['first', 'second', 'fourth'] }}
    />,
  );
  expect(button('References (2/3)')).toBeDefined();
  expect(screen.getAllByRole('img', { name: /Reference/ })).toHaveLength(3);
});

it('places the live generation stage by the browsable preview, including outside closed mobile controls', async () => {
  mocks.generationBusy = true;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  const agent = createAgent();
  render(<Studio studio={makeStudio()} />);
  const label = '2 of 3 · Creating your design';
  const bar = screen.getByRole('progressbar', { name: label });
  expect(bar.getAttribute('aria-valuenow')).toBe('50');
  expect(
    screen.getByLabelText('Creative prompt').closest('fieldset')?.disabled,
  ).toBe(true);
  expect(
    screen.getByRole('button', { name: 'Save version' }).closest('fieldset')
      ?.disabled,
  ).toBe(true);
  expect(
    screen.getByRole('button', { name: 'Publish Design' }).closest('fieldset')
      ?.disabled,
  ).toBe(true);
  expectNamedControls(agent);
  fireEvent.click(screen.getByRole('button', { name: 'Events' }));
  expect(screen.getByTestId('canvas-frame').getAttribute('data-page')).toBe(
    'events',
  );
  setDesktop(false);
  expect(screen.getByRole('progressbar', { name: label })).toBeDefined();
});

it('only submits a validated unsaved preview against its working parent', async () => {
  const studio = makeStudio();
  render(<Studio studio={studio} />);
  const submit = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Generate (1 AI Credit)',
  });
  const radius = screen.getByLabelText('Corner radius');
  fireEvent.change(radius, { target: { value: 'invalid' } });
  expect(submit.disabled).toBe(true);
  fireEvent.change(radius, { target: { value: '29px' } });
  fireEvent.click(submit);
  expect(mocks.generate).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      parentVersionId: studio.working.id,
      preview: expect.objectContaining({
        tokens: expect.objectContaining({ '--tw-radius': '29px' }),
        themeConfig: defaultThemeConfig,
        cssOverrides: expect.stringContaining('#tw-hero'),
      }),
    }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Advanced CSS & External AI' }),
  );
  fireEvent.input(screen.getByLabelText('Advanced CSS'), {
    target: { value: 'body{}' },
  });
  expect(submit.disabled).toBe(true);
  await screen.findByText(/ten valid style rules/);
  expect(submit.disabled).toBe(true);
  expect(mocks.saveManualVersion).not.toHaveBeenCalled();
});

it('names the private reference and external import controls and diagnoses invalid choices in Indonesian', async () => {
  Element.prototype.checkVisibility = () => true;
  const studio = makeStudio({ references: ['file'] });
  render(
    <Studio
      studio={{ ...studio, structure: { ...studio.structure, locale: 'id' } }}
    />,
  );
  const click = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));
  click('Referensi');
  expect(expectNamedControls(createAgent())).toContain('Pilih referensi 1');
  click('Pilih referensi 1');
  click('Lepas referensi 1');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  click('Hapus referensi 1');
  expect(confirm).toHaveBeenCalledWith(
    'Hapus referensi 1 secara permanen? Tindakan ini tidak dapat dibatalkan.',
  );
  confirm.mockRestore();
  click('CSS lanjutan & AI eksternal');
  const output = screen.getByLabelText('CSS lanjutan');
  expect(expectNamedControls(createAgent())).toContain('CSS lanjutan');
  fireEvent.input(output, {
    target: { value: '{"themeConfig":{"hero":"bad"}}' },
  });
  expect(await screen.findByText(/Periksa themeConfig.hero/)).toBeDefined();
  expect(screen.getByRole('button', { name: 'Save version' })).toHaveProperty(
    'disabled',
    true,
  );
});

it('copies the creative brief, palette and private reference count without IDs', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const before = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  try {
    render(<Studio studio={makeStudio({ references: ['private-file-id'] })} />);
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    fireEvent.change(screen.getByLabelText('Creative prompt'), {
      target: { value: 'Candlelit courtyard' },
    });
    click('editorial');
    click('References');
    click('Select reference 1');
    fireEvent.click(screen.getByLabelText('Let AI decide'));
    const color = screen.getByRole('textbox', { name: 'Color 1' });
    fireEvent.change(color, { target: { value: '#987654' } });
    fireEvent.keyDown(color, { key: 'Enter' });
    click('Advanced CSS & External AI');
    fireEvent.input(screen.getByLabelText('Advanced CSS'), {
      target: { value: 'invalid!' },
    });
    await screen.findByText(/last valid CSS/);
    click('Copy prompt');
    expect(writeText).toHaveBeenCalledOnce();
    const prompt = writeText.mock.calls[0][0];
    expect(prompt).toContain('Candlelit courtyard');
    expect(prompt).toContain('"vibes":["editorial"]');
    expect(prompt).toContain('#987654');
    expect(prompt).toContain('"images":1');
    expect(prompt).not.toMatch(/private-file-id|invalid!/);
  } finally {
    if (before) Object.defineProperty(navigator, 'clipboard', before);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});
