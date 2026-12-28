import { generatedCss } from '../generated-style';
import { APICallError } from 'ai';
import { expect, it, vi } from 'vitest';
import { MockLanguageModelV4 } from 'ai/test';
import { generateDesign } from '@/lib/designs/gemini';
import { starterCss } from '@/lib/designs/starter';

const brief = {
  structure: {
    locale: 'id',
    sections: ['tw-hero', 'tw-story', 'Alice'],
    occasionCount: 2,
    hasHeroPhoto: true,
    hasVideoCover: false,
    galleryPhotoCount: 3,
    partners: ['Alice'],
    guests: ['Bob'],
    url: 'https://private',
  },
  creative: {
    vibes: ['editorial'],
    palette: ['#123456'],
    prompt: 'quiet and floral',
  },
  parent: {
    tokens: { '--tw-accent': '#ffeedd' },
    sanitizedCss: '#tw-hero{padding:12px;content:"Alice"}',
    googleFonts: ['Inter'],
  },
  lineage: ['editorial #123456 Alice', 'Bob https://private'],
  images: [],
};
function reply(output: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(output) }],
    finishReason: { unified: 'stop' as const, raw: 'STOP' },
    usage: {
      inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
      outputTokens: { total: 500, text: 500, reasoning: 0 },
    },
    warnings: [],
  };
}
const valid = {
  summary: 'Editorial',
  tokens: {},
  googleFonts: ['Misspelled'],
  cssOverrides: generatedCss,
};
function lifecycle() {
  return { phase: vi.fn(), complete: vi.fn(), refund: vi.fn() };
}
it('sends only structural and creative data with the guarded manifest, validates and records usage', async () => {
  const model = new MockLanguageModelV4({
    modelId: 'pro',
    doGenerate: reply(valid),
  });
  const run = lifecycle();
  await generateDesign(brief, { primary: model, fallback: model }, run);
  const payload = JSON.stringify(model.doGenerateCalls[0].prompt);
  for (const part of [
    '#tw-hero',
    '#tw-story',
    'quiet and floral',
    'Ignore',
    'padding:12px',
    '#ffeedd',
  ])
    expect(payload).toContain(part);
  expect(payload).not.toMatch(/Alice|Bob|private/);
  expect(run.complete).toHaveBeenCalledWith(
    expect.objectContaining({
      summary: 'Editorial',
      google_fonts_json: expect.arrayContaining(['Cormorant Garamond']),
    }),
    expect.objectContaining({
      input_tokens: 100,
      output_tokens: 500,
      model_used: 'pro',
      sanitizer_warnings_count: 1,
    }),
  );
  expect(run.refund).not.toHaveBeenCalled();
});
it('retries a transient error once then repairs the Flash response with exact sanitizer feedback', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: async () => {
      throw new APICallError({
        message: 'busy',
        url: 'fake',
        requestBodyValues: {},
        statusCode: 503,
      });
    },
  });
  const fallback = new MockLanguageModelV4({
    modelId: 'flash',
    doGenerate: [reply({ ...valid, cssOverrides: 'body{}' }), reply(valid)],
  });
  const run = lifecycle();
  await generateDesign(brief, { primary, fallback }, run);
  expect(primary.doGenerateCalls).toHaveLength(2);
  expect(fallback.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(fallback.doGenerateCalls[1].prompt)).toContain(
    'Include at least ten valid style rules.',
  );
  expect(run.complete).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      input_tokens: 200,
      output_tokens: 1000,
      model_used: 'flash',
      repair_retry_triggered: true,
      fallback_triggered: true,
    }),
  );
});
it('repairs schema failures just once, requesting one refund on the reserved run', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: reply({ ...valid, googleFonts: 32 }),
  });
  const run = lifecycle();
  await generateDesign(brief, { primary, fallback: primary }, run);
  expect(primary.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(primary.doGenerateCalls[1].prompt)).toContain(
    'expected array',
  );
  expect(run.complete).not.toHaveBeenCalled();
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'invalid_output',
    expect.objectContaining({
      input_tokens: 200,
      repair_retry_triggered: true,
    }),
  );
});

it('refunds on a safety refusal without trying to bypass it on another model', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: {
      ...reply(valid),
      content: [],
      finishReason: { unified: 'content-filter', raw: 'SAFETY' },
    },
  });
  const fallback = new MockLanguageModelV4({ doGenerate: reply(valid) });
  const run = lifecycle();
  await generateDesign(brief, { primary, fallback }, run);
  expect(primary.doGenerateCalls).toHaveLength(1);
  expect(fallback.doGenerateCalls).toHaveLength(0);
  expect(run.refund).toHaveBeenCalledOnce();
  expect(run.complete).not.toHaveBeenCalled();
});

it('requests settlement of the same reservation when writing the version fails', async () => {
  const primary = new MockLanguageModelV4({ doGenerate: reply(valid) });
  const run = lifecycle();
  run.complete.mockRejectedValue(new Error('cap reached'));
  await generateDesign(brief, { primary, fallback: primary }, run);
  expect(primary.doGenerateCalls).toHaveLength(1);
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'generation_failed',
    expect.objectContaining({ estimated_cost_usd: 0.005125 }),
  );
});

it('reports the CSS parse reason and location without quoting input in the repair request', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: [
      reply({ ...valid, cssOverrides: '\n#tw-hero{color Alice;}' }),
      reply(valid),
    ],
  });
  await generateDesign(brief, { primary, fallback: primary }, lifecycle());
  const retry = JSON.stringify(primary.doGenerateCalls[1].prompt);
  expect(retry).toContain('Colon is expected at line 2, column 16');
  expect(retry).not.toContain('Alice');
});

it('keeps contact details from the creative prompt out of Gemini requests', async () => {
  const primary = new MockLanguageModelV4({ doGenerate: reply(valid) });
  await generateDesign(
    {
      ...brief,
      creative: {
        ...brief.creative,
        prompt:
          'quiet and floral #AliceAndBob #d3a04f +62 (812) 345-6789 alice@example.org https://private/photo.jpg',
      },
    },
    { primary, fallback: primary },
    lifecycle(),
  );
  const payload = JSON.stringify(primary.doGenerateCalls[0].prompt);
  expect(payload).toContain('quiet and floral');
  expect(payload).toContain('#d3a04f');
  expect(payload).not.toMatch(/Alice|Bob|812|6789|example.org|private/);
});

it('requests the missing pages when a hero and ten rules survive but the subpages are unstyled', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: reply({ ...valid, cssOverrides: starterCss }),
  });
  const run = lifecycle();
  await generateDesign(brief, { primary, fallback: primary }, run);
  expect(run.complete).not.toHaveBeenCalled();
  expect(primary.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(primary.doGenerateCalls[1].prompt)).toContain(
    'Missing styles for Events, RSVP, Gifts, FAQ',
  );
  expect(run.refund).toHaveBeenCalledOnce();
});
