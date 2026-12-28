import { it, expect } from 'vitest';
import {
  readGeneration,
  generationRejection,
} from '@/components/canvas/generation-transport';
it('streams complete progress events across HTTP chunk boundaries and reports a disconnection', async () => {
  const body = new ReadableStream({
    start(c) {
      for (const part of [
        '{"runId":"r","pha',
        'se":"generating"}\n{"runId":"r","phase":"sanitizing"}\n',
        '{"runId":',
      ])
        c.enqueue(new TextEncoder().encode(part));
      c.close();
    },
  });
  const events: string[] = [];
  await expect(
    readGeneration(new Response(body), (event) => events.push(event.phase)),
  ).rejects.toThrow();
  expect(events).toEqual(['generating', 'sanitizing']);
});
it.each([
  [409, 'generation_in_progress', /already/],
  [409, 'version_limit_reached', /50-version/],
  [429, 'rate_limited', /17 seconds/],
  [402, 'insufficient_credits', /Top Up/],
] as const)(
  'explains %s %s without starting another request',
  async (status, error, feedback) => {
    const response = Response.json(
      { error },
      { status, headers: { 'Retry-After': '17' } },
    );
    expect((await generationRejection(response)).message).toMatch(feedback);
  },
);

it('explains Indonesian credit rejection without implying a refund', async () => {
  const response = Response.json(
    { error: 'insufficient_credits' },
    { status: 402 },
  );
  expect((await generationRejection(response, 'id')).message).toContain(
    'Isi ulang Kredit AI',
  );
});
