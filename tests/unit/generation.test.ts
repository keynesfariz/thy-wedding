import { generatedCss, artDirection, reply } from '../generated-style';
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
  starter: true,
  parent: {
    tokens: { '--tw-accent': '#ffeedd' },
    sanitizedCss: '#tw-hero{padding:12px;content:"Alice"}',
    googleFonts: ['Inter'],
  },
  lineage: ['editorial #123456 Alice', 'Bob https://private'],
  images: [],
};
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
      creative: {
        ...brief.creative,
        prompt:
          'quiet and floral /wedding/example?invite=ABCdef123456 invite=Other123token',
      },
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
  expect(payload + pro).not.toMatch(/ABCdef123456|Other123token/);
  expect(run.phase.mock.calls).toEqual([['generating'], ['sanitizing']]);
  expect(run.complete).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      summary: 'Editorial',
      google_fonts_json: artDirection.googleFonts,
      theme_config_json: {
        ...artDirection.themeConfig,
        motion: 'expressive',
        motionDuration: 800,
      },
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
    'schema_validation',
    expect.objectContaining({
      input_tokens: 200,
      repair_retry_triggered: true,
    }),
    { stage: 'director', fields: ['googleFonts'] },
  );
});

it('gives Stage 1 and Stage 2 independent 1-retry repair budgets so a Director retry does not starve the Stylist', async () => {
  const director = new MockLanguageModelV4({
    modelId: 'gemini-2.5-flash',
    doGenerate: [
      reply({ ...artDirection, googleFonts: 32 }),
      reply(artDirection),
    ],
  });
  const stylist = new MockLanguageModelV4({
    modelId: 'gemini-2.5-pro',
    doGenerate: [reply({ ...valid, cssOverrides: 'body{}' }), reply(valid)],
  });
  const run = lifecycle();
  await generateDesign(brief, { director, stylist }, run);
  expect(director.doGenerateCalls).toHaveLength(2);
  expect(stylist.doGenerateCalls).toHaveLength(2);
  expect(JSON.stringify(director.doGenerateCalls[1].prompt)).toContain(
    'googleFonts',
  );
  expect(JSON.stringify(stylist.doGenerateCalls[1].prompt)).toContain(
    'Include at least ten valid style rules.',
  );
  expect(run.phase.mock.calls).toEqual([['generating'], ['sanitizing']]);
  expect(run.complete).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ summary: 'Editorial' }),
    expect.objectContaining({
      input_tokens: 400,
      output_tokens: 2000,
      model_used: 'gemini-2.5-pro',
      repair_retry_triggered: true,
      fallback_triggered: false,
    }),
  );
  expect(run.refund).not.toHaveBeenCalled();
});

it('still caps Stage 2 at one repair retry after Stage 1 recovers on retry', async () => {
  const director = new MockLanguageModelV4({
    modelId: 'gemini-2.5-flash',
    doGenerate: [
      reply({ ...artDirection, googleFonts: 32 }),
      reply(artDirection),
    ],
  });
  const bad = reply({ ...valid, cssOverrides: 'body{}' });
  const stylist = new MockLanguageModelV4({
    modelId: 'gemini-2.5-pro',
    doGenerate: [bad, bad],
  });
  const run = lifecycle();
  await generateDesign(brief, { director, stylist }, run);
  expect(director.doGenerateCalls).toHaveLength(2);
  expect(stylist.doGenerateCalls).toHaveLength(2);
  expect(run.complete).not.toHaveBeenCalled();
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'insufficient_rules',
    expect.objectContaining({
      repair_retry_triggered: true,
    }),
    { stage: 'stylist', reason: 'insufficient_rules' },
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
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'generation_failed',
    expect.objectContaining({ input_tokens: 100 }),
    { stage: 'director', reason: 'content_filter' },
  );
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
    { stage: 'settlement', reason: 'completion_failed' },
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
  expect(run.refund).toHaveBeenCalledExactlyOnceWith(
    'missing_styles',
    expect.objectContaining({ repair_retry_triggered: true }),
    {
      stage: 'stylist',
      missingGroups: ['Events', 'RSVP', 'Gifts', 'FAQ', 'States'],
    },
  );
});

it('sends both stages complete scoped typography, ornaments, responsive CSS and only style-safe context', async () => {
  const director = flash();
  const stylist = new MockLanguageModelV4({ doGenerate: reply(valid) });
  const css =
    '.tw-invitation-root{--tw-ai-Alice:2px}.tw-invitation-root .tw-story-card{border:2px double var(--tw-accent);font-style:italic;letter-spacing:var(--tw-ai-Alice);content:"Alice";padding:env(Alice);margin:628125553333px;color:navy;text-align:justify}.tw-Alice{color:red}@container tw-page (width<500px){.tw-invitation-root .tw-faq-question{font-weight:600;letter-spacing:3px}}';
  await generateDesign(
    {
      ...brief,
      parent: {
        ...brief.parent,
        sanitizedCss: css,
        themeConfig: { hero: 'editorial-arch' },
      },
      lineage: ['batik kawung jawa sage Alice'],
    },
    { director, stylist },
    lifecycle(),
  );
  for (const model of [director, stylist]) {
    const prompt = JSON.stringify(model.doGenerateCalls[0].prompt);
    expect(prompt).toContain(
      'border:2px double var(--tw-accent);font-style:italic;letter-spacing:var(--tw-ai-',
    );
    expect(prompt).toContain(
      '@container tw-page (width<500px){.tw-invitation-root .tw-faq-question{font-weight:600;letter-spacing:3px}}',
    );
    expect(prompt).toContain('color:navy;text-align:justify');
    expect(prompt).toContain('editorial-arch');
    expect(prompt).toContain('batik kawung jawa sage');
    expect(prompt).not.toMatch(/Alice|Bob|private|628125553333|env\(/);
  }
});

it('rejects a CSS attempt to undo the preserved typeface after a targeted hero change', async () => {
  const director = new MockLanguageModelV4({
    doGenerate: reply({ ...artDirection, changes: ['hero'] }),
  });
  const stylist = new MockLanguageModelV4({
    doGenerate: [
      reply({
        ...valid,
        cssOverrides: generatedCss + '.tw-couple-names{font-family:Arial}',
      }),
      reply(valid),
    ],
  });
  const run = lifecycle();
  await generateDesign(
    {
      ...brief,
      starter: false,
      parent: {
        ...brief.parent,
        themeConfig: { hero: 'editorial-arch', motion: 'subtle' },
        googleFonts: ['Fraunces'],
      },
      creative: { ...brief.creative, prompt: 'Change hero to split' },
    },
    { director, stylist },
    run,
  );
  expect(stylist.doGenerateCalls).toHaveLength(2);
  expect(run.complete).toHaveBeenCalledWith(
    expect.objectContaining({
      theme_config_json: expect.objectContaining({
        hero: 'split',
        motion: 'subtle',
      }),
      google_fonts_json: ['Fraunces', 'Plus Jakarta Sans', 'Pinyon Script'],
      raw_css: generatedCss + '#tw-hero{padding:12px}',
    }),
    expect.anything(),
  );
});

it.each([
  '.tw-input{border:#000}',
  '.tw-rsvp-radio-dot{background:var(--tw-surface)}',
  '.tw-cover-names{color:#161815}',
])(
  'requests repair of hidden controls or text and settles exhausted attempts once for %s',
  async (css) => {
    const bad = reply({ ...valid, cssOverrides: generatedCss + css });
    for (const repaired of [true, false]) {
      const stylist = new MockLanguageModelV4({
        doGenerate: [bad, repaired ? reply(valid) : bad],
      });
      const run = lifecycle();
      await generateDesign(brief, { director: flash(), stylist }, run);
      expect(stylist.doGenerateCalls).toHaveLength(2);
      expect(JSON.stringify(stylist.doGenerateCalls[1].prompt)).toContain(
        css.split('{')[0],
      );
      expect(run.complete).toHaveBeenCalledTimes(repaired ? 1 : 0);
      expect(run.refund).toHaveBeenCalledTimes(repaired ? 0 : 1);
    }
  },
);

it('sends all failing selectors and offending properties/values in a single Stage 2 repair prompt', async () => {
  const stylist = new MockLanguageModelV4({
    modelId: 'gemini-2.5-pro',
    doGenerate: [
      reply({
        ...valid,
        cssOverrides:
          generatedCss +
          '.tw-textarea{background:#111}' +
          '.tw-input{border:#000}' +
          '.tw-couple-names{font-size:4cqi}',
      }),
      reply(valid),
    ],
  });
  const run = lifecycle();
  await generateDesign(brief, { director: flash(), stylist }, run);
  expect(stylist.doGenerateCalls).toHaveLength(2);
  const retryPrompt = JSON.stringify(stylist.doGenerateCalls[1].prompt);
  for (const part of [
    '.tw-textarea',
    'background: #111',
    '.tw-input',
    'border: #000',
    '.tw-couple-names',
    'font-size: 4cqi',
  ]) {
    expect(retryPrompt).toContain(part);
  }
  expect(run.complete).toHaveBeenCalledOnce();
  expect(run.refund).not.toHaveBeenCalled();
});

it('completes without retry when benign sanitizer adjustments and drops leave valid contrast and hook coverage', async () => {
  const stylist = new MockLanguageModelV4({
    modelId: 'gemini-2.5-pro',
    doGenerate: reply({
      ...valid,
      cssOverrides:
        generatedCss +
        '.tw-story-card{z-index:99;made-up-property:value;padding:1rem}',
    }),
  });
  const run = lifecycle();
  await generateDesign(brief, { director: flash(), stylist }, run);
  expect(stylist.doGenerateCalls).toHaveLength(1);
  expect(run.refund).not.toHaveBeenCalled();
  expect(run.complete).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      sanitized_css: expect.stringContaining(
        '.tw-story-card{z-index:40;padding:1rem}',
      ),
    }),
    expect.objectContaining({
      repair_retry_triggered: false,
      sanitizer_warnings_count: 2,
    }),
  );
  expect(run.complete.mock.calls[0][0].sanitized_css).not.toContain(
    'made-up-property',
  );
});

it('keeps deliberate CSS except for explicitly requested properties, including responsive detail', async () => {
  const director = new MockLanguageModelV4({
    doGenerate: reply({
      ...artDirection,
      cssChanges: ['#tw-hero letter-spacing'],
    }),
  });
  const stylist = new MockLanguageModelV4({
    doGenerate: reply({
      ...valid,
      cssOverrides: generatedCss + '#tw-hero{letter-spacing:5px}',
    }),
  });
  const run = lifecycle();
  await generateDesign(
    {
      ...brief,
      starter: false,
      creative: { ...brief.creative, prompt: 'Make hero tracking 5px' },
      parent: {
        ...brief.parent,
        sanitizedCss:
          '.tw-invitation-root #tw-hero{letter-spacing:3px;text-align:justify}@media (max-width:640px){.tw-invitation-root .tw-story-card{padding:18px}}',
      },
    },
    { director, stylist },
    run,
  );
  expect(run.complete).toHaveBeenCalledOnce();
  const saved = run.complete.mock.calls[0][0].sanitized_css;
  expect(saved).toContain('letter-spacing:5px');
  expect(saved).not.toContain('letter-spacing:3px');
  expect(saved).toContain('text-align:justify');
  expect(saved).toContain(
    '@media (max-width:640px){.tw-invitation-root .tw-story-card{padding:18px}}',
  );
});

it('preserves the effective manual choice even when the stylist repeats then overrides it', async () => {
  const stylist = new MockLanguageModelV4({
    doGenerate: reply({
      ...valid,
      cssOverrides:
        generatedCss +
        '#tw-hero{letter-spacing:3px}#tw-hero{letter-spacing:1px}',
    }),
  });
  const run = lifecycle();
  await generateDesign(
    {
      ...brief,
      starter: false,
      parent: {
        ...brief.parent,
        sanitizedCss:
          '.tw-invitation-root #tw-hero{letter-spacing:3px}.tw-invitation-root .tw-section-title{color:navy}',
      },
    },
    { director: flash(), stylist },
    run,
  );
  expect(run.complete).toHaveBeenCalledOnce();
  const saved = run.complete.mock.calls[0][0].sanitized_css;
  expect(saved.lastIndexOf('letter-spacing:3px')).toBeGreaterThan(
    saved.lastIndexOf('letter-spacing:1px'),
  );
  expect(saved).toContain('color:navy');
});

it.each([
  ['Change only the motif', '3px', [], 2],
  ['Make hero tracking 5px', '5px', ['#tw-hero letter-spacing'], 1],
] as const)(
  'preserves grouped styles on other targets in cascade order for "%s"',
  async (prompt, tracking, cssChanges, retainedCount) => {
    const director = new MockLanguageModelV4({
      doGenerate: reply({ ...artDirection, cssChanges }),
    });
    const stylist = new MockLanguageModelV4({
      doGenerate: reply({
        ...valid,
        cssOverrides:
          generatedCss + '#tw-hero{letter-spacing:' + tracking + '}',
      }),
    });
    const run = lifecycle();
    await generateDesign(
      {
        ...brief,
        starter: false,
        creative: { ...brief.creative, prompt },
        parent: {
          ...brief.parent,
          sanitizedCss:
            '.tw-invitation-root #tw-hero,.tw-invitation-root .tw-story-card{padding:7px;letter-spacing:3px;padding-left:11px}',
        },
      },
      { director, stylist },
      run,
    );
    expect(run.complete).toHaveBeenCalledOnce();
    const saved = run.complete.mock.calls[0][0].sanitized_css;
    expect(saved).toContain('#tw-hero{letter-spacing:' + tracking + '}');
    expect(saved).toMatch(/\.tw-story-card\{[^}]*letter-spacing:3px/);
    expect(saved.match(/letter-spacing:3px/g)).toHaveLength(retainedCount);
    expect(saved).toContain('padding:7px');
    expect(saved.lastIndexOf('letter-spacing:3px')).toBeGreaterThan(
      saved.indexOf('padding:7px'),
    );
    expect(saved.indexOf('padding-left:11px')).toBeGreaterThan(
      saved.lastIndexOf('letter-spacing:3px'),
    );
  },
);

it.each([
  {
    name: 'director invalid_palette',
    director: reply({
      ...artDirection,
      tokens: { ...artDirection.tokens, '--tw-radius': '9999px' },
    }),
    stylist: reply(valid),
    code: 'invalid_palette',
    detail: { stage: 'director', reason: 'invalid_palette' },
  },
  {
    name: 'stylist schema_validation',
    director: reply(artDirection),
    stylist: reply({ summary: '', cssOverrides: generatedCss }),
    code: 'schema_validation',
    detail: { stage: 'stylist', fields: ['summary'] },
  },
  {
    name: 'stylist css_parse_error without quoting raw identifiers',
    director: reply(artDirection),
    stylist: reply({ ...valid, cssOverrides: '\n#tw-hero{color Alice;}' }),
    code: 'css_parse_error',
    detail: {
      stage: 'stylist',
      location: 'Colon is expected at line 2, column 16',
    },
  },
  {
    name: 'stylist budget_exceeded',
    director: reply(artDirection),
    stylist: reply({
      ...valid,
      cssOverrides: generatedCss + ' '.repeat(132 * 1024),
    }),
    code: 'budget_exceeded',
    detail: { stage: 'stylist', reason: 'budget_exceeded' },
  },
  {
    name: 'stylist missing_hero_rule',
    director: reply(artDirection),
    stylist: reply({
      ...valid,
      cssOverrides: Array.from(
        { length: 10 },
        (_, i) => `.tw-story-card{padding:${i + 1}px}`,
      ).join(''),
    }),
    code: 'missing_hero_rule',
    detail: { stage: 'stylist', reason: 'missing_hero_rule' },
  },
  {
    name: 'stylist unsafe_css without leaking hostile URLs',
    director: reply(artDirection),
    stylist: reply({
      ...valid,
      cssOverrides:
        generatedCss +
        '.tw-input{position:fixed;background:url(https://evil.example/secret)}',
    }),
    code: 'unsafe_css',
    detail: { stage: 'stylist', warningCodes: ['removed_declaration'] },
  },
  {
    name: 'stylist invalid_font',
    director: reply(artDirection),
    stylist: reply({
      ...valid,
      cssOverrides: generatedCss + '.tw-couple-names{font-family:Arial}',
    }),
    code: 'invalid_font',
    detail: { stage: 'stylist', reason: 'invalid_font' },
  },
  {
    name: 'stylist invalid_contrast with sanitized structured violations',
    director: reply(artDirection),
    stylist: reply({
      ...valid,
      cssOverrides:
        generatedCss +
        '.tw-input{border:#000}.tw-Alice{content:"alice@example.org"}',
    }),
    code: 'invalid_contrast',
    detail: {
      stage: 'stylist',
      violations: [
        { selector: '.tw-input', property: 'border', value: '#000' },
        { selector: 'custom_selector', property: 'content' },
      ],
    },
  },
])(
  'persists granular sub-code and PII-free detail for $name',
  async ({ director, stylist, code, detail }) => {
    const run = lifecycle();
    await generateDesign(
      brief,
      {
        director: new MockLanguageModelV4({
          modelId: 'gemini-2.5-flash',
          doGenerate: director,
        }),
        stylist: new MockLanguageModelV4({
          modelId: 'gemini-2.5-pro',
          doGenerate: stylist,
        }),
      },
      run,
    );
    expect(run.complete).not.toHaveBeenCalled();
    expect(run.refund).toHaveBeenCalledExactlyOnceWith(
      code,
      expect.objectContaining({ repair_retry_triggered: true }),
      detail,
    );
    const serialized = JSON.stringify(run.refund.mock.calls[0][2]);
    expect(serialized).not.toMatch(
      /Alice|alice@example\.org|evil\.example|secret/,
    );
  },
);
