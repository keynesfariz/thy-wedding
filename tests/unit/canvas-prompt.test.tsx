// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { Composer } from '@/components/canvas/composer';
afterEach(cleanup);
it('composes a bounded brief from the working version with multiple vibes and optional colors', () => {
  const generate = vi.fn();
  render(
    <Composer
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
  fireEvent.change(prompt, { target: { value: 'Evening' } });
  fireEvent.click(screen.getByRole('button', { name: 'romantic' }));
  fireEvent.click(screen.getByRole('button', { name: 'classic' }));
  const submit = screen.getByRole('button', { name: 'Generate (1 AI Credit)' });
  fireEvent.click(submit);
  expect(generate).toHaveBeenCalledWith({
    parentVersionId: 'version',
    palette: [],
    vibes: ['romantic', 'classic'],
    prompt: 'Evening',
    referenceIds: [],
  });
  fireEvent.click(screen.getByLabelText('AI decides'));
  for (let i = 0; i < 3; i++)
    fireEvent.click(screen.getByRole('button', { name: 'Add color' }));
  expect(screen.queryByRole('button', { name: 'Add color' })).toBeNull();
  fireEvent.click(submit);
  expect(generate.mock.calls[1][0].palette).toHaveLength(4);
});

it('offers free editing when starter and wallet credits run out', () => {
  render(
    <Composer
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
  expect(screen.getByRole('alert').textContent).toContain(
    'Version Rollback and free Remixes',
  );
});

it('allows Studio generation without a Wedding, reference uploads or wallet credits', () => {
  const generate = vi.fn();
  render(
    <Composer
      parent="v1"
      weddingId={null}
      usage={0}
      credits={null}
      full={false}
      generation={{ message: '', busy: false, generate }}
    />,
  );
  expect(screen.queryByText('Add reference')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Generate (Studio)' }));
  expect(generate).toHaveBeenCalledOnce();
});
