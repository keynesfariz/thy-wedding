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
  preparePrompt: async (_id: string, raw: string) => raw,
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

import { Activity } from 'react';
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

function tab(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }));
}
it('separates AI generation, customization and CSS in a resizable panel', async () => {
  render(<Studio studio={makeStudio()} />);
  expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
    'AI Generate',
    'Customize',
    'External CSS',
  ]);
  expect(
    screen.getByRole('separator', { name: 'Resize controls' }),
  ).toBeDefined();
  expect(screen.getByRole('button', { name: 'Add reference' })).toBeDefined();
  const aiDecides = screen.getByLabelText('Let AI decide');
  fireEvent.click(aiDecides);
  fireEvent.click(screen.getByRole('button', { name: 'Add color' }));
  fireEvent.click(screen.getByRole('button', { name: 'Generate Design' }));
  expect(mocks.generate).toHaveBeenCalledWith(
    expect.objectContaining({
      palette: ['#545f43', '#faf7f1'],
    }),
  );

  // Manual edits update the preview immediately and mark unsaved changes.
  tab('Customize');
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
    name: 'History · v2',
  });
  fireEvent.click(historyTrigger);
  const sheet = screen.getByRole('dialog', { hidden: true });
  expect(sheet.getAttribute('data-side')).toBe('right');
  expect(
    within(sheet).getByRole('button', { name: 'Preview v1', hidden: true }),
  ).toBeDefined();
});

it('opens History Sheet, previews without losing unsaved edits, guards Work on this version with discard dialog, and blocks switching while generating', async () => {
  mocks.previewVersion.mockResolvedValue({
    id: '019c0000-0000-7000-8000-000000000001',
    version_number: 1,
    sanitizedCss: '.tw-invitation-root{--tw-accent:#112233}',
    googleFonts: [],
  });
  const studio = makeStudio();
  const view = render(<Studio studio={studio} />);

  // Make an unsaved edit first.
  tab('Customize');
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '22px' },
  });
  await waitFor(() => {
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-radius:22px');
  });

  // Open History Sheet from the single Toolbar trigger.
  const trigger = screen.getByRole('button', { name: 'History · v2' });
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
  tab('Customize');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '22px',
  );
  expect(screen.getAllByText('Unsaved changes').length).toBeGreaterThan(0);

  // Work on this version shows a cancellable discard warning when unsaved edits exist.
  fireEvent.click(trigger);
  const openSheet = screen.getByRole('dialog', { hidden: true });
  fireEvent.click(
    within(openSheet).getByRole('button', {
      name: 'Work on this version v1',
      hidden: true,
    }),
  );
  expect(mocks.switchVersion).not.toHaveBeenCalled();

  const alert = screen.getByRole('alertdialog', { hidden: true });
  expect(alert.hasAttribute('data-open')).toBe(true);
  fireEvent.click(
    within(alert).getByRole('button', { name: 'Cancel', hidden: true }),
  );
  expect(mocks.switchVersion).not.toHaveBeenCalled();
  tab('Customize');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '22px',
  );

  // Confirming discard switches version.
  fireEvent.click(
    within(openSheet).getByRole('button', {
      name: 'Work on this version v1',
      hidden: true,
    }),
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

  // Active generation disables Work on this version.
  mocks.generationBusy = true;
  view.rerender(<Studio studio={studio} />);
  fireEvent.click(screen.getByRole('button', { name: 'History · v2' }));
  const busySheet = screen.getByRole('dialog', { hidden: true });
  expect(
    within(busySheet).getByRole<HTMLButtonElement>('button', {
      name: 'Work on this version v1',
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
  tab('Customize');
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
  tab('AI Generate');
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  expect(
    screen
      .getByRole('button', { name: 'editorial' })
      .getAttribute('aria-pressed'),
  ).toBe('true');
  tab('Customize');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '16px',
  );

  // Dismiss mobile drawer and reopen it.
  fireEvent.click(screen.getByRole('button', { name: 'Close controls' }));
  fireEvent.click(editTrigger);
  tab('AI Generate');
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  tab('Customize');
  expect(screen.getByLabelText<HTMLInputElement>('Corner radius').value).toBe(
    '16px',
  );

  // Resize back to desktop.
  setDesktop(true);
  tab('AI Generate');
  expect(
    screen.getByLabelText<HTMLTextAreaElement>('Creative prompt').value,
  ).toBe('Candlelit courtyard');
  tab('Customize');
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
      name: 'Generate Design',
    }).disabled,
  ).toBe(true);
  tab('Customize');
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'Save Version' })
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
      name: 'Generate Design',
    }).disabled,
  ).toBe(false);
});

it('exposes accessible names for all interactive controls in the unified Canvas and History Sheet', async () => {
  render(<Studio studio={makeStudio()} />);
  const agent = createAgent();
  expectNamedControls(agent);

  const trigger = screen.getByRole('button', { name: 'History · v2' });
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

  tab('Customize');
  const heroGroup = screen.getByRole('radiogroup', { name: 'Hero' });
  fireEvent.click(within(heroGroup).getByRole('radio', { name: 'Full Bleed' }));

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

  fireEvent.click(screen.getByRole('button', { name: 'Save Version' }));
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
  tab('Customize');
  expect(screen.queryByRole('button', { name: 'Add color' })).toBeNull();
  expect(screen.getByRole('textbox', { name: 'Accent' })).toHaveProperty(
    'value',
    '#545f43',
  );
  const accent = screen.getByRole('textbox', { name: 'Accent' });
  fireEvent.change(accent, { target: { value: '#216135' } });
  fireEvent.keyDown(accent, { key: 'Enter' });
  tab('AI Generate');
  await waitFor(() => {
    expect(
      screen.getByRole<HTMLInputElement>('textbox', { name: 'Color 1' }).value,
    ).toBe('#862344');
    expect(
      screen.getByTestId('canvas-frame').getAttribute('data-css'),
    ).toContain('--tw-accent:#216135');
  });

  fireEvent.click(screen.getByRole('button', { name: 'Generate Design' }));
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

  expect(expectNamedControls(createAgent())).toContain('Select reference 1');
  for (const i of [1, 2, 3]) fireEvent.click(button('Select reference ' + i));
  expect(button('Select reference 4').disabled).toBe(true);
  expect(button('Add reference').disabled).toBe(true);
  fireEvent.click(button('Detach reference 2'));
  expect(button('Select reference 2').disabled).toBe(false);
  fireEvent.click(button('Select reference 4'));
  fireEvent.click(button('Generate Design'));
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
  expect(screen.getByText(/Private references · 2 \/ 3/)).toBeDefined();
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
    screen.getByRole('button', { name: 'Generate Design' }).closest('fieldset')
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
    name: 'Generate Design',
  });
  tab('Customize');
  const radius = screen.getByLabelText('Corner radius');
  fireEvent.change(radius, { target: { value: 'invalid' } });
  tab('AI Generate');
  expect(submit.disabled).toBe(true);
  tab('Customize');
  fireEvent.change(screen.getByLabelText('Corner radius'), {
    target: { value: '29px' },
  });
  tab('AI Generate');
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
  tab('External CSS');
  fireEvent.input(screen.getByLabelText('Advanced CSS'), {
    target: { value: 'body{}' },
  });
  tab('AI Generate');
  expect(submit.disabled).toBe(true);
  tab('External CSS');
  await screen.findByText(/ten valid style rules/);
  tab('AI Generate');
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

  expect(expectNamedControls(createAgent())).toContain('Pilih referensi 1');
  click('Pilih referensi 1');
  click('Lepas referensi 1');
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  click('Hapus referensi 1');
  expect(confirm).toHaveBeenCalledWith(
    'Hapus referensi 1 secara permanen? Tindakan ini tidak dapat dibatalkan.',
  );
  confirm.mockRestore();
  tab('CSS eksternal');
  const output = screen.getByLabelText('CSS lanjutan');
  expect(expectNamedControls(createAgent())).toContain('CSS lanjutan');
  fireEvent.input(output, {
    target: { value: '{"themeConfig":{"hero":"bad"}}' },
  });
  expect(await screen.findByText(/Periksa themeConfig.hero/)).toBeDefined();
  expect(screen.getByRole('button', { name: 'Save Version' })).toHaveProperty(
    'disabled',
    true,
  );
});

it('copies the creative brief, palette and selected reference ordinals without IDs', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const before = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  try {
    render(
      <Studio
        studio={makeStudio({
          references: ['private-file-id', 'private-file-id-2'],
        })}
      />,
    );
    const click = (name: string) =>
      fireEvent.click(screen.getByRole('button', { name }));
    fireEvent.change(screen.getByLabelText('Creative prompt'), {
      target: { value: 'Candlelit courtyard' },
    });
    click('editorial');

    click('Select reference 2');
    fireEvent.click(screen.getByLabelText('Let AI decide'));
    const color = screen.getByRole('textbox', { name: 'Color 1' });
    fireEvent.change(color, { target: { value: '#987654' } });
    fireEvent.keyDown(color, { key: 'Enter' });
    tab('Customize');
    fireEvent.change(screen.getByLabelText('Corner radius'), {
      target: { value: '17px' },
    });
    tab('External CSS');
    const summary = (
      await screen.findByRole('region', {
        name: 'Prompt Context Summary',
      })
    ).textContent;
    for (const value of [
      'Candlelit courtyard',
      'editorial',
      '#987654',
      '17px',
      'Reference 2',
    ])
      expect(summary).toContain(value);
    expect(summary).not.toContain('private-file-id');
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
    expect(prompt).toContain('"images":["Reference 2"]');
    expect(prompt).not.toMatch(/private-file-id|invalid!/);
  } finally {
    if (before) Object.defineProperty(navigator, 'clipboard', before);
    else Reflect.deleteProperty(navigator, 'clipboard');
  }
});

it('reveals Save only when the Design name changes and opens a separate full preview', () => {
  render(<Studio studio={makeStudio()} />);
  const name = screen.getByLabelText('Design name');
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  fireEvent.change(name, { target: { value: 'Rose gold' } });
  expect(screen.getByRole('button', { name: 'Save' })).toBeDefined();
  fireEvent.change(name, { target: { value: 'Garden Editorial' } });
  expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
  expect(
    screen
      .getByRole('link', { name: /Open Full Preview/ })
      .getAttribute('target'),
  ).toBe('_blank');
});

it('closes the palette popover when the canvas is hidden', async () => {
  const studio = makeStudio();
  const canvas = (mode: 'visible' | 'hidden') => (
    <Activity mode={mode}>
      <Studio studio={studio} />
    </Activity>
  );
  const { rerender } = render(canvas('visible'));
  fireEvent.click(screen.getByLabelText('Let AI decide'));
  const pick = screen.getByRole('button', { name: 'Pick Color 1' });
  fireEvent.click(pick);
  await waitFor(() => expect(pick.getAttribute('aria-expanded')).toBe('true'));
  rerender(canvas('hidden'));
  rerender(canvas('visible'));
  expect(
    screen
      .getByRole('button', { name: 'Pick Color 1' })
      .getAttribute('aria-expanded'),
  ).toBe('false');
});

it('shows legacy expressive timing until a manual duration is set', () => {
  const studio = makeStudio();
  studio.working.themeConfig = { ...defaultThemeConfig, motion: 'expressive' };
  render(<Studio studio={studio} />);
  tab('Customize');
  expect(screen.getByText(/0.72s/)).toBeDefined();
  tab('External CSS');
  expect(
    screen.getByRole('region', { name: 'Prompt Context Summary' }).textContent,
  ).toContain('expressive · 720ms');
});
