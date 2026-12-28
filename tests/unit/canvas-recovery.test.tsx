// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor, cleanup } from '@testing-library/react';
import { useGeneration } from '@/components/canvas/generate';
import type { StudioModel } from '@/lib/designs/studio';
const refresh = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
const studio = {
  designId: 'd',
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
