import { generatedCss, artDirection } from '../generated-style';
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
const valid = { summary: 'Editorial', cssOverrides: generatedCss };
function lifecycle() {
  return { phase: vi.fn(), complete: vi.fn(), refund: vi.fn() };
}
function flash() {
  return new MockLanguageModelV4({
    modelId: 'gemini-2.5-flash',
    doGenerate: reply(artDirection),
  });
}
it('extracts art direction from private images, repairs colors before Pro, then saves the verified settings once', async () => {
  const director = flash();
  const stylist = new MockLanguageModelV4({
    modelId: 'gemini-2.5-pro',
    doGenerate: reply(valid),
  });
  const run = lifecycle();
  await generateDesign(
    {
      ...brief,
      images: [
        {
          type: 'file',
          mediaType: 'image/png',
          data: new Uint8Array([123, 124]),
        },
      ],
    },
    { director, stylist },
    run,
  );
  const payload = JSON.stringify(director.doGenerateCalls[0].prompt);
  for (const part of [
    '#tw-hero',
    '#tw-story',
    'quiet and floral',
    'Ignore',
    'padding:12px',
    '#ffeedd',
    'image/png',
  ])
    expect(payload).toContain(part);
  expect(payload).not.toMatch(/Alice|Bob|private/);
  const pro = JSON.stringify(stylist.doGenerateCalls[0].prompt);
  for (const part of [
    '.tw-faq-question',
    'batik-border',
    'delicate margins',
    '--tw-ink',
    'Lora',
  ])
    expect(pro).toContain(part);
  expect(pro).not.toMatch(/Alice|Bob|image\/png|#fefefe/);
  expect(run.phase.mock.calls).toEqual([['generating'], ['sanitizing']]);
  expect(run.complete).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      summary: 'Editorial',
      google_fonts_json: artDirection.googleFonts,
      theme_config_json: artDirection.themeConfig,
    }),
    expect.objectContaining({
      input_tokens: 200,
      output_tokens: 1000,
      model_used: 'gemini-2.5-pro',
      sanitizer_warnings_count: 0,
    }),
  );
  const saved = run.complete.mock.calls[0][0].tokens_json;
  expect(saved['--tw-ink']).not.toBe('#fefefe');
  expect(pro).toContain(saved['--tw-ink']);
  expect(run.refund).not.toHaveBeenCalled();
});
it('repairs invalid CSS on Pro without repeating extraction or regressing progress', async () => {
  const director = flash();
  const stylist = new MockLanguageModelV4({
    modelId: 'pro',
    doGenerate: [reply({ ...valid, cssOverrides: 'body{}' }), reply(valid)],
  });
  const run = lifecycle();
  await generateDesign(brief, { director, stylist }, run);
  expect(director.doGenerateCalls).toHaveLength(1);
  expect(stylist.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(stylist.doGenerateCalls[1].prompt)).toContain(
    'Include at least ten valid style rules.',
  );
  expect(run.phase.mock.calls).toEqual([['generating'], ['sanitizing']]);
  expect(run.complete).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      input_tokens: 300,
      output_tokens: 1500,
      model_used: 'pro',
      repair_retry_triggered: true,
      fallback_triggered: false,
    }),
  );
});
it('repairs schema failures just once, requesting one refund on the reserved run', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: reply({ ...artDirection, googleFonts: 32 }),
  });
  const run = lifecycle();
  await generateDesign(brief, { director: primary, stylist: flash() }, run);
  expect(primary.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(primary.doGenerateCalls[1].prompt)).toContain(
    'googleFonts',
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
  await generateDesign(brief, { director: primary, stylist: fallback }, run);
  expect(primary.doGenerateCalls).toHaveLength(1);
  expect(fallback.doGenerateCalls).toHaveLength(0);
  expect(run.refund).toHaveBeenCalledOnce();
  expect(run.complete).not.toHaveBeenCalled();
});

it('requests settlement of the same reservation when writing the version fails', async () => {
  const primary = new MockLanguageModelV4({ doGenerate: reply(valid) });
  const run = lifecycle();
  run.complete.mockRejectedValue(new Error('cap reached'));
  await generateDesign(brief, { director: flash(), stylist: primary }, run);
  expect(primary.doGenerateCalls).toHaveLength(1);
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'generation_failed',
    expect.objectContaining({
      estimated_cost_usd: expect.closeTo(0.006405, 6),
    }),
  );
});

it('reports the CSS parse reason and location without quoting input in the repair request', async () => {
  const primary = new MockLanguageModelV4({
    doGenerate: [
      reply({ ...valid, cssOverrides: '\n#tw-hero{color Alice;}' }),
      reply(valid),
    ],
  });
  await generateDesign(
    brief,
    { director: flash(), stylist: primary },
    lifecycle(),
  );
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
    { director: primary, stylist: flash() },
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
  await generateDesign(brief, { director: flash(), stylist: primary }, run);
  expect(run.complete).not.toHaveBeenCalled();
  expect(primary.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(primary.doGenerateCalls[1].prompt)).toContain(
    'Missing styles for Events, RSVP, Gifts, FAQ',
  );
  expect(run.refund).toHaveBeenCalledOnce();
});
