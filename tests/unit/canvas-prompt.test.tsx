// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import {
  Composer as Panel,
  useComposerState,
} from '@/components/canvas/composer';

function Composer(props: Omit<React.ComponentProps<typeof Panel>, 'state'>) {
  return <Panel {...props} state={useComposerState(props.references)} />;
}

afterEach(cleanup);

it('leads with prompt, visible References and Palette, vibes, cost, and Generate', () => {
  const generate = vi.fn();

  render(
    <Composer
      designId="d"
      references={[]}
      parent="version"
      weddingId="w"
      credits={1}
      full={false}
      usage={12}
      generation={{ message: '', busy: false, generate }}
    />,
  );
  const prompt = screen.getByLabelText<HTMLTextAreaElement>('Creative prompt');
  expect(prompt.maxLength).toBe(500);
  const upload = screen.getByRole('button', { name: 'Add reference' });
  const palette = screen.getByLabelText('Let AI decide');
  const romantic = screen.getByRole('button', { name: 'romantic' });
  const submit = screen.getByRole('button', { name: 'Generate Design' });

  expect(
    prompt.compareDocumentPosition(upload) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    upload.compareDocumentPosition(palette) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    palette.compareDocumentPosition(romantic) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    romantic.compareDocumentPosition(submit) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(screen.getByText(/1 AI Credit per generation/)).toBeDefined();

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
      name: 'Generate Design',
    }).disabled,
  ).toBe(true);
  expect(
    screen
      .getByRole('link', { name: 'Top Up AI Credits' })
      .getAttribute('href'),
  ).toBe('/dashboard/weddings/w/billing');
  expect(screen.getByRole('alert').textContent).toContain('Save Version');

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
      name: 'Generate Design',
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

  expect(screen.getByRole('button', { name: 'Add reference' })).toBeDefined();
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(screen.getByText(/0 AI Credits per generation/)).toBeDefined();
  fireEvent.click(screen.getByRole('button', { name: 'Generate Design' }));
  expect(generate).toHaveBeenCalledOnce();
});
