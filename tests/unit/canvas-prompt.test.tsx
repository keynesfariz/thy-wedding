// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { Composer } from '@/components/canvas/composer';

afterEach(cleanup);

it('leads with prompt, quick access to References and Palette, vibes, cost, and Generate', () => {
  const generate = vi.fn();
  const openPalette = vi.fn();
  render(
    <Composer
      designId="d"
      references={[]}
      parent="version"
      weddingId="w"
      credits={1}
      full={false}
      usage={12}
      onOpenPalette={openPalette}
      generation={{ message: '', busy: false, generate }}
    />,
  );
  const prompt = screen.getByLabelText<HTMLTextAreaElement>('Creative prompt');
  expect(prompt.maxLength).toBe(500);
  const refsToggle = screen.getByRole('button', { name: /References/i });
  const paletteShortcut = screen.getByRole('button', { name: /Palette/i });
  const romantic = screen.getByRole('button', { name: 'romantic' });
  const submit = screen.getByRole('button', { name: 'Generate (1 AI Credit)' });

  expect(
    prompt.compareDocumentPosition(refsToggle) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    refsToggle.compareDocumentPosition(paletteShortcut) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    paletteShortcut.compareDocumentPosition(romantic) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    romantic.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText(/1 AI Credit per generation/)).toBeDefined();

  fireEvent.click(paletteShortcut);
  expect(openPalette).toHaveBeenCalledOnce();

  fireEvent.change(prompt, { target: { value: 'Evening' } });
  fireEvent.click(romantic);
  fireEvent.click(screen.getByRole('button', { name: 'classic' }));
  fireEvent.click(submit);
  expect(generate).toHaveBeenCalledWith({
    parentVersionId: 'version',
    palette: [],
    vibes: ['romantic', 'classic'],
    prompt: 'Evening',
    referenceIds: [],
  });
});

it('offers free editing when starter and wallet credits run out and enforces the 50-version limit', () => {
  const { rerender } = render(
    <Composer
      designId="d"
      references={[]}
      parent="version"
      weddingId="w"
      credits={0}
      full={false}
      usage={50}
      generation={{ message: '', busy: false, generate: vi.fn() }}
    />,
  );
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Generate (1 AI Credit)',
    }).disabled,
  ).toBe(true);
  expect(
    screen
      .getByRole('link', { name: 'Top Up AI Credits' })
      .getAttribute('href'),
  ).toBe('/dashboard/weddings/w/billing');
  expect(screen.getByRole('alert').textContent).toContain('Save version');

  rerender(
    <Composer
      designId="d"
      references={[]}
      parent="version"
      weddingId="w"
      credits={2}
      full={true}
      usage={12}
      generation={{ message: '', busy: false, generate: vi.fn() }}
    />,
  );
  expect(
    screen.getByRole<HTMLButtonElement>('button', {
      name: 'Generate (1 AI Credit)',
    }).disabled,
  ).toBe(true);
  expect(
    screen.getByText('This Design has reached the 50-version limit.'),
  ).toBeDefined();
});

it('shows zero AI Credit cost for Studio generation and offers private references outside Wedding storage', () => {
  const generate = vi.fn();
  render(
    <Composer
      designId="d"
      references={[]}
      parent="v1"
      weddingId={null}
      usage={0}
      credits={null}
      full={false}
      generation={{ message: '', busy: false, generate }}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /References/i }));
  expect(screen.getByRole('button', { name: 'Add reference' })).toBeDefined();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByText(/0 AI Credits per generation/)).toBeDefined();
  fireEvent.click(
    screen.getByRole('button', { name: 'Generate (0 AI Credits)' }),
  );
  expect(generate).toHaveBeenCalledOnce();
});
