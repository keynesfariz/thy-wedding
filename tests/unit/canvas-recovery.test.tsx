// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor, cleanup } from '@testing-library/react';
import { useGeneration } from '@/components/canvas/generate';
import { toast } from '@/components/ui/toast';
import type { StudioModel } from '@/lib/designs/studio';
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const studio = {
  designId: 'd',
  working: { id: 'v' },
  activeRun: null,
  versions: [],
  structure: { locale: 'en' },
} as unknown as StudioModel;
const brief = {
  parentVersionId: 'v',
  prompt: 'Soft light',
  referenceIds: ['r'],
  vibes: [],
  palette: [],
};
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('reconciles a dropped POST before the first byte using its original ID and waits for the saved version', async () => {
  const response = Promise.withResolvers<Response>();
  const http = vi
    .fn()
    .mockRejectedValueOnce(Error('disconnected'))
    .mockReturnValueOnce(response.promise);
  vi.stubGlobal('fetch', http);
  const { result, rerender } = renderHook((model) => useGeneration(model), {
    initialProps: studio,
  });
  await act(async () => {
    await Promise.all([
      result.current.generate(brief),
      result.current.generate(brief),
    ]);
  });
  const { runId } = JSON.parse(http.mock.calls[0][1].body);
  expect(runId).toBeTruthy();
  expect(http.mock.calls[1][0]).toBe('/api/designs/d/runs/' + runId);
  expect(result.current.busy).toBe(true);
  response.resolve(
    Response.json({ runId, phase: 'completed', versionId: 'saved' }),
  );
  await waitFor(() => expect(result.current.progress).toBe(100));
  expect(result.current.busy).toBe(true);
  rerender({ ...studio, versions: [{ id: 'saved' }] } as StudioModel);
  expect(result.current.busy).toBe(false);
  expect(http).toHaveBeenCalledTimes(2);
});
it.each([true, false])(
  'restores a verified Indonesian stage and reports only confirmed refunds (%s)',
  async (refunded) => {
    const response = Promise.withResolvers<Response>();
    vi.stubGlobal('fetch', vi.fn().mockReturnValue(response.promise));
    const { result } = renderHook(() =>
      useGeneration({
        ...studio,
        structure: { ...studio.structure, locale: 'id' },
        activeRun: { id: 'r', phase: 'sanitizing' },
      }),
    );
    expect(result.current.progress).toBe(75);
    expect(result.current.message).toBe('3 dari 3 · Memeriksa desain Anda');
    response.resolve(Response.json({ runId: 'r', phase: 'failed', refunded }));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(result.current.message).toContain('mencoba lagi');
    expect(result.current.message.includes('dikembalikan')).toBe(refunded);
    expect(result.current.progress).toBeNull();
  },
);

it('keeps the draft locked while a lost POST is still preparing its first reservation', async () => {
  vi.useFakeTimers();
  try {
    const http = vi.fn().mockRejectedValueOnce(Error('disconnected'));
    for (let i = 0; i < 6; i++)
      http.mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', http);
    const { result } = renderHook(() => useGeneration(studio));
    await act(() => result.current.generate(brief));
    const { runId } = JSON.parse(http.mock.calls[0][1].body);
    http
      .mockResolvedValueOnce(Response.json({ runId, phase: 'generating' }))
      .mockResolvedValueOnce(
        Response.json({ runId, phase: 'failed', refunded: true }),
      );
    await act(() => vi.advanceTimersByTimeAsync(7600));
    expect(result.current.busy).toBe(true);
    expect(result.current.message).not.toMatch(/failed|refunded|reload/i);
    await act(() => result.current.generate(brief));
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.progress).toBe(50);
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(result.current.busy).toBe(false);
    expect(result.current.message).toContain('refunded');
    for (const [url] of http.mock.calls.slice(1))
      expect(url).toBe('/api/designs/d/runs/' + runId);
  } finally {
    vi.useRealTimers();
  }
});

it('replays the original reservation key and draft if the POST never arrived', async () => {
  vi.useFakeTimers();
  try {
    const http = vi.fn().mockRejectedValueOnce(Error('disconnected'));
    for (let i = 0; i < 20; i++)
      http.mockResolvedValueOnce(new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', http);
    const { result } = renderHook(() => useGeneration(studio));
    await act(() => result.current.generate(brief));
    const { runId } = JSON.parse(http.mock.calls[0][1].body);
    http.mockResolvedValueOnce(
      new Response(
        JSON.stringify({ runId, phase: 'failed', refunded: false }) + '\n',
      ),
    );
    await act(() => vi.advanceTimersByTimeAsync(30000));
    expect(http.mock.calls[21]).toEqual(http.mock.calls[0]);
    expect(result.current.message).toContain('failed');
    expect(result.current.message).not.toContain('refunded');
    expect(result.current.busy).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

it.each([
  [
    'en',
    'invalid_contrast',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'en',
    'unsafe_css',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'en',
    'missing_styles',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'en',
    'schema_validation',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'en',
    'css_parse_error',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'en',
    'invalid_palette',
    'Generation failed. Select Generate to retry. 1 AI Credit refunded.',
  ],
  [
    'id',
    'invalid_contrast',
    'Pembuatan desain gagal. Pilih Generate untuk mencoba lagi. 1 Kredit AI dikembalikan.',
  ],
  [
    'id',
    'unsafe_css',
    'Pembuatan desain gagal. Pilih Generate untuk mencoba lagi. 1 Kredit AI dikembalikan.',
  ],
  [
    'id',
    'schema_validation',
    'Pembuatan desain gagal. Pilih Generate untuk mencoba lagi. 1 Kredit AI dikembalikan.',
  ],
] as const)(
  'shows a plain refund message in %s for %s without leaking sub-codes or technical internals',
  async (locale, errorCode, expectedMessage) => {
    const toastError = vi.spyOn(toast, 'error').mockImplementation(() => '');
    const http = vi.fn().mockImplementation(async (_url, init) => {
      const { runId } = JSON.parse(String(init?.body ?? '{}'));
      const lines = [
        { runId, phase: 'reserving_credit' },
        { runId, phase: 'generating' },
        { runId, phase: 'sanitizing' },
        { runId, phase: 'failed', refunded: true, errorCode },
      ];
      return new Response(
        lines.map((line) => JSON.stringify(line)).join('\n') + '\n',
        { headers: { 'Content-Type': 'application/x-ndjson' } },
      );
    });
    vi.stubGlobal('fetch', http);
    const { result } = renderHook(() =>
      useGeneration({
        ...studio,
        structure: { ...studio.structure, locale },
      }),
    );
    await act(() => result.current.generate(brief));
    await waitFor(() => expect(result.current.busy).toBe(false));
    expect(result.current.progress).toBeNull();
    expect(result.current.message).toBe(expectedMessage);
    expect(result.current.message).not.toContain(errorCode);
    expect(result.current.message).not.toMatch(
      /css|selector|zod|schema|\.tw-/i,
    );
    expect(toastError).toHaveBeenCalledExactlyOnceWith(expectedMessage);
  },
);
