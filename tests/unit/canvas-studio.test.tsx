// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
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
    style: { sanitizedCss: string; googleFonts: string[] };
  }>,
  generate: vi.fn(),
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
    message: '',
    busy: false,
    generate: mocks.generate,
  }),
}));
vi.mock('@/components/canvas/frame', () => ({
  CanvasFrame: (props: {
    page: string;
    demo: boolean;
    style: { sanitizedCss: string; googleFonts: string[] };
  }) => {
    mocks.frameProps.push(props);
    return (
      <div
        data-testid="canvas-frame"
        data-page={props.page}
        data-demo={String(props.demo)}
        data-css={props.style.sanitizedCss}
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
});

function makeStudio(overrides: Record<string, unknown> = {}): StudioModel {
  const v1 = {
    id: '019c0000-0000-7000-8000-000000000001',
    version_number: 1,
    parent_version_id: null,
    source: 'starter',
    summary: 'Initial Design',
  };
  const v2 = {
    id: '019c0000-0000-7000-8000-000000000002',
    version_number: 2,
    parent_version_id: v1.id,
    source: 'manual',
    summary: 'Manual tweak',
  };
  return {
    weddingId: '019c0000-0000-7000-8000-000000000100',
    designId: '019c0000-0000-7000-8000-000000000200',
    wedding: demoWedding,
    baseCss: '',
    activeRun: null,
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

  const aiDecides = screen.getByLabelText('AI decides');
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

  // History and Working version remain accessible without tabs.
  expect(screen.getByLabelText('Working version')).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'History' }));
  expect(screen.getByRole('button', { name: 'Preview v1' })).toBeDefined();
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

it('exposes accessible names for all interactive controls in the unified Canvas', () => {
  render(<Studio studio={makeStudio()} />);
  const agent = createAgent();
  expectNamedControls(agent);
});
