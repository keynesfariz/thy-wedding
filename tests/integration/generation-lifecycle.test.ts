import {
  cookies,
  admin,
  weddingId,
  designId,
  login,
  calls,
  reserve,
  generate,
  reconnect,
  events,
  seedVersion,
} from './generation-fixture';
import { expect, it, vi } from 'vitest';
import { generatedCss } from '../generated-style';
import { switchVersion } from '@/components/canvas/actions';
import { loadStudio } from '@/lib/designs/studio';
import { starterCss } from '@/lib/designs/starter';
import { saveManualVersion } from '@/components/canvas/save';

it('serializes parallel attempts for the final starter credit', async () => {
  const editor = await login(true);
  const results = await Promise.all([
    reserve(editor),
    reserve(editor),
    reserve(editor),
  ]);
  expect(results.filter((r) => r.error?.code === '23505')).toHaveLength(2);
  const run = results.find((r) => r.data)?.data;
  expect(run).toMatchObject({
    starter_credits_remaining: 0,
    wallet_credits_balance: 0,
    credit_source: 'wedding_starter',
  });
  const { data } = await admin
    .from('ai_credit_transactions')
    .select('delta')
    .eq('wedding_id', weddingId)
    .throwOnError();
  expect(data).toEqual([{ delta: -1 }]);
  await admin
    .rpc('refund_generation_credit', {
      p_run_id: run!.run_id,
      p_error_code: 'cancelled',
    })
    .throwOnError();
});
it('denies signed out and foreign users and returns the active run to the Collaborator', async () => {
  cookies.mockResolvedValue({ getAll: () => [] });
  expect((await generate()).status).toBe(401);
  const actor = await login(true);
  const { data } = await reserve(actor).throwOnError();
  const response = await generate();
  expect(response.status).toBe(409);
  expect(await response.json()).toMatchObject({ runId: data.run_id });
  expect(await (await reconnect(data.run_id)).json()).toMatchObject({
    phase: 'reserving_credit',
  });
  await login(false);
  expect((await generate()).status).toBe(404);
  expect((await reconnect(data.run_id)).status).toBe(404);
  await admin
    .rpc('refund_generation_credit', {
      p_run_id: data.run_id,
      p_error_code: 'cancelled',
    })
    .throwOnError();
});

it('streams repair, stores an immutable result and refunds terminal failure before throttling', async () => {
  const actor = await login(true);
  await admin
    .from('profiles')
    .update({ wallet_credits_balance: 1 })
    .eq('id', actor)
    .throwOnError();
  const parent = await seedVersion();
  const path = weddingId + '/' + crypto.randomUUID() + '.png';
  const storage = admin.storage.from('design-references');
  const upload = await storage.upload(path, Buffer.from('reference bytes'), {
    contentType: 'image/png',
  });
  if (upload.error) throw upload.error;
  const { data: reference } = await admin
    .from('media_assets')
    .insert({
      wedding_id: weddingId,
      bucket_id: 'design-references',
      storage_path: path,
      mime_type: 'image/png',
      size_bytes: 15,
      category: 'ai_reference',
      status: 'ready',
    })
    .select('id')
    .single()
    .throwOnError();
  const success = await events(
    await generate({
      parentVersionId: parent.id,
      referenceIds: [reference.id],
      vibes: ['romantic'],
      prompt: 'Floral',
    }),
  );
  await storage.remove([path]);
  expect(calls[0]).toContain('cmVmZXJlbmNlIGJ5dGVz');
  expect(calls[0]).not.toContain(path);
  expect(calls.slice(1).join('')).not.toContain('cmVmZXJlbmNlIGJ5dGVz');
  expect(success.map((e) => e.phase)).toEqual([
    'reserving_credit',
    'generating',
    'sanitizing',
    'completed',
  ]);
  const { runId, versionId } = success.at(-1);
  expect(await (await reconnect(runId)).json()).toEqual(success.at(-1));
  const { data: version } = await admin
    .from('design_versions')
    .select(
      'source,parent_version_id,raw_css,created_by,designs!design_versions_design_id_fkey(current_version_id)',
    )
    .eq('id', versionId)
    .single()
    .throwOnError();
  expect(version).toMatchObject({
    source: 'ai',
    parent_version_id: parent.id,
    raw_css: generatedCss + '#tw-hero{padding:6px}',
    created_by: actor,
    designs: { current_version_id: versionId },
  });
  const { data: run } = await admin
    .from('generation_runs')
    .select('*')
    .eq('id', runId)
    .single()
    .throwOnError();
  expect(run).toMatchObject({
    repair_retry_triggered: true,
    input_tokens: 300,
    output_tokens: 1500,
    status: 'succeeded',
    credit_source: 'wedding_starter',
  });
  const failure = (
    await events(await generate({ parentVersionId: versionId }))
  ).at(-1);
  expect(failure).toMatchObject({
    phase: 'failed',
    refunded: true,
    errorCode: 'unsafe_css',
  });
  expect(Object.keys(failure).sort()).toEqual([
    'errorCode',
    'phase',
    'refunded',
    'runId',
  ]);
  expect(await (await reconnect(failure.runId)).json()).toEqual(failure);
  const { data: failedRun } = await admin
    .from('generation_runs')
    .select('status,error_code,error_detail,repair_retry_triggered')
    .eq('id', failure.runId)
    .single()
    .throwOnError();
  expect(failedRun).toEqual({
    status: 'failed',
    error_code: 'unsafe_css',
    error_detail: { stage: 'stylist', warningCodes: ['removed_declaration'] },
    repair_retry_triggered: true,
  });
  expect(
    (
      await admin
        .from('profiles')
        .select('wallet_credits_balance')
        .eq('id', actor)
        .single()
    ).data?.wallet_credits_balance,
  ).toBe(1);
  expect(calls.join('')).not.toContain('CanaryPartner');
  expect(calls[3]).toContain('romantic');
  for (const body of [
    { referenceIds: [crypto.randomUUID()] },
    { prompt: 'x'.repeat(501) },
    { palette: ['red'] },
  ]) {
    expect((await generate(body)).status).toBe(400);
  }
  const throttled = await generate();
  expect(throttled.status).toBe(429);
  expect(Number(throttled.headers.get('retry-after'))).toBeGreaterThan(0);
  expect(calls).toHaveLength(6);
  expect(calls[5]).toContain('Removed an invalid or unsafe declaration');
  expect(calls[5]).not.toContain('invalid.example');
  const { data: versions } = await admin
    .from('design_versions')
    .select('id')
    .eq('design_id', designId)
    .order('version_number')
    .throwOnError();
  expect(versions).toEqual([{ id: parent.id }, { id: versionId }]);
  const { data: ledger } = await admin
    .from('ai_credit_transactions')
    .select('delta')
    .eq('generation_run_id', failure.runId)
    .order('delta')
    .throwOnError();
  expect(ledger).toEqual([{ delta: -1 }, { delta: 1 }]);
});

it('recovers independently across Stage 1 and Stage 2 with full-list feedback, clamp() cqi, and benign sanitizer drops', async () => {
  await login(true);
  const parent = await seedVersion();
  const stream = await events(
    await generate({
      parentVersionId: parent.id,
      prompt: 'hardened pipeline recovery',
    }),
  );
  expect(stream.map((e) => e.phase)).toEqual([
    'reserving_credit',
    'generating',
    'sanitizing',
    'completed',
  ]);
  expect(calls).toHaveLength(4);
  expect(calls[1]).toContain('valid corner radius in px');
  for (const part of [
    '.tw-textarea',
    'background: #111',
    '.tw-input',
    'border: #000',
    '.tw-couple-names',
    'font-size: 4cqi',
  ]) {
    expect(calls[3]).toContain(part);
  }
  const { runId, versionId } = stream.at(-1);
  const { data: version } = await admin
    .from('design_versions')
    .select('sanitized_css')
    .eq('id', versionId)
    .single()
    .throwOnError();
  expect(version.sanitized_css).toContain(
    '.tw-couple-names{font-size:clamp(1.25rem,4cqi,3rem)}',
  );
  expect(version.sanitized_css).toContain(
    '.tw-story-card{z-index:40;padding:1rem}',
  );
  expect(version.sanitized_css).not.toContain('made-up-property');
  const { data: run } = await admin
    .from('generation_runs')
    .select(
      'status,repair_retry_triggered,sanitizer_warnings_count,input_tokens,output_tokens',
    )
    .eq('id', runId)
    .single()
    .throwOnError();
  expect(run).toEqual({
    status: 'succeeded',
    repair_retry_triggered: true,
    sanitizer_warnings_count: 2,
    input_tokens: 400,
    output_tokens: 2000,
  });
  const { data: ledger } = await admin
    .from('ai_credit_transactions')
    .select('delta')
    .eq('generation_run_id', runId)
    .throwOnError();
  expect(ledger).toEqual([{ delta: -1 }]);
});

it('commits stale Collaborator wallet recovery even if the next actor cannot afford a reservation', async () => {
  const actor = await login(true);
  await admin
    .from('weddings')
    .update({ starter_credits_remaining: 0 })
    .eq('id', weddingId)
    .throwOnError();
  await admin
    .from('profiles')
    .update({ wallet_credits_balance: 1 })
    .eq('id', actor)
    .throwOnError();
  const { data: stale } = await reserve(actor).throwOnError();
  await admin
    .from('generation_runs')
    .update({ started_at: new Date(Date.now() - 240000).toISOString() })
    .eq('id', stale.run_id)
    .throwOnError();
  await login(true);
  expect((await generate()).status).toBe(402);
  const { data } = await admin
    .from('ai_credit_transactions')
    .select('delta,user_id,wedding_id')
    .eq('generation_run_id', stale.run_id)
    .eq('reason', 'generation_refund')
    .throwOnError();
  expect(data).toEqual([{ delta: 1, user_id: actor, wedding_id: null }]);
  expect(await (await reconnect(stale.run_id)).json()).toMatchObject({
    phase: 'failed',
    refunded: true,
    errorCode: 'stale_timeout',
  });
});

it('denies polling when membership is revoked after admission and before the status read', async () => {
  const actor = await login(true);
  const { data } = await reserve(actor).throwOnError();
  const call = globalThis.fetch;
  const transport = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (request, options) => {
      const result = await call(request, options);
      if (
        String(request).includes('/rest/v1/wedding_collaborators?') &&
        options?.method === 'GET'
      ) {
        await admin
          .from('wedding_collaborators')
          .delete()
          .eq('user_id', actor)
          .throwOnError();
      }
      return result;
    });
  try {
    expect((await reconnect(data.run_id)).status).toBe(404);
  } finally {
    transport.mockRestore();
  }
});

it('can resume a run finishing during Canvas hydration and reads its new working pointer with one debit', async () => {
  const actor = await login(true);
  const parent = await seedVersion();
  await admin
    .from('designs')
    .update({ current_version_id: parent.id })
    .eq('id', designId)
    .throwOnError();
  const { data: run } = await reserve(actor).throwOnError();
  const call = globalThis.fetch;
  let finished = false;
  const transport = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (request, options) => {
      const result = await call(request, options);
      if (!finished && String(request).includes('/rest/v1/designs?')) {
        finished = true;
        await admin
          .rpc('complete_generation', {
            p_run_id: run.run_id,
            p_result: {
              summary: 'Finished',
              tokens_json: {},
              google_fonts_json: [],
              sanitized_css: starterCss,
              raw_css: starterCss,
              sanitizer_version: 'test',
            },
          })
          .throwOnError();
      }
      return result;
    });
  try {
    const snapshot = await loadStudio(weddingId, designId);
    expect(finished).toBe(true);
    const current = await loadStudio(weddingId, designId);
    expect(current.working.summary).toBe('Finished');
    const version = snapshot.activeRun
      ? (await (await reconnect(snapshot.activeRun.id)).json()).versionId
      : snapshot.working.id;
    expect(version).toBe(current.working.id);
    const { data } = await admin
      .from('ai_credit_transactions')
      .select('delta')
      .eq('wedding_id', weddingId)
      .throwOnError();
    expect(data).toEqual([{ delta: -1 }]);
  } finally {
    transport.mockRestore();
  }
});

it.each([
  ['reserving_credit', 'gemini-2.5-flash'],
  ['generating', 'gemini-2.5-pro'],
  ['sanitizing', '/rpc/complete_generation'],
])(
  'reconnects during %s and settles once even if the completion response is lost',
  async (phase, gate) => {
    await login(true);
    const parent = await seedVersion();
    const runId = crypto.randomUUID();
    const request = { runId, parentVersionId: parent.id };
    const blocked = Promise.withResolvers<void>();
    const original = globalThis.fetch;
    const transport = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, options) => {
        if (String(input).includes(gate)) await blocked.promise;
        const response = await original(input, options);
        if (String(input).includes('/rpc/complete_generation'))
          throw Error('lost response');
        return response;
      });
    try {
      const response = await generate(request);
      expect(response.status).toBe(200);
      const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader();
      for (const expected of ['reserving_credit', 'generating', 'sanitizing']) {
        const chunk = await reader.read();
        expect(JSON.parse(chunk.value!)).toEqual({ runId, phase: expected });
        if (expected === phase) break;
      }
      await reader.cancel();
      expect(await (await reconnect(runId)).json()).toEqual({ runId, phase });
      expect((await generate(request)).status).toBe(409);
      blocked.resolve();
      await expect
        .poll(async () => (await (await reconnect(runId)).json()).phase)
        .toBe('completed');
      const { versionId } = await (await reconnect(runId)).json();
      expect((await generate({ runId })).status).toBe(409);
      expect(
        (
          await admin
            .from('design_versions')
            .select(
              'id,parent_version_id,designs!design_versions_design_id_fkey(current_version_id)',
            )
            .eq('design_id', designId)
            .eq('source', 'ai')
            .throwOnError()
        ).data,
      ).toEqual([
        {
          id: versionId,
          parent_version_id: parent.id,
          designs: { current_version_id: versionId },
        },
      ]);
      expect(
        (
          await admin
            .from('ai_credit_transactions')
            .select('delta')
            .eq('wedding_id', weddingId)
            .throwOnError()
        ).data,
      ).toEqual([{ delta: -1 }]);
      expect(calls).toHaveLength(3);
    } finally {
      blocked.resolve();
      transport.mockRestore();
    }
  },
);

it('blocks concurrent saves and version switches, and refuses to complete after membership revocation', async () => {
  const actor = await login(true);
  const parent = await seedVersion();
  const { data: run } = await reserve(actor).throwOnError();
  expect(
    await saveManualVersion({
      designId,
      parentVersionId: parent.id,
      tokens: {},
      googleFonts: [],
      cssOverrides: starterCss,
    }),
  ).toBeTruthy();
  expect(
    await switchVersion({ weddingId, designId, versionId: parent.id }),
  ).toBeTruthy();
  await admin
    .from('wedding_collaborators')
    .delete()
    .eq('user_id', actor)
    .throwOnError();
  const { error } = await admin.rpc('complete_generation', {
    p_run_id: run.run_id,
    p_result: {},
  });
  expect(error?.code).toBe('42501');
  expect(
    (
      await admin
        .from('design_versions')
        .select('id')
        .eq('design_id', designId)
        .throwOnError()
    ).data,
  ).toEqual([parent]);
});

it.each(['gemini-2.5-flash', 'gemini-2.5-pro', '/rpc/complete_generation'])(
  'refunds once after a failure at %s and permits a fresh retry',
  async (gate) => {
    await login(true);
    const parent = await seedVersion();
    const request = { runId: crypto.randomUUID(), parentVersionId: parent.id };
    const original = globalThis.fetch;
    const transport = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input, options) => {
        if (String(input).includes(gate)) throw Error('offline');
        const response = await original(input, options);
        if (String(input).includes('/rpc/refund_generation_credit'))
          throw Error('refund response lost');
        return response;
      });
    try {
      const last = (await events(await generate(request))).at(-1);
      expect(last).toMatchObject({
        runId: request.runId,
        phase: 'failed',
        refunded: true,
      });
      expect(await (await reconnect(request.runId)).json()).toEqual(last);
      expect((await generate(request)).status).toBe(409);
      const { data } = await admin
        .from('design_versions')
        .select('id')
        .eq('design_id', designId)
        .throwOnError();
      expect(data).toEqual([parent]);
    } finally {
      transport.mockRestore();
    }
    calls.length = 0;
    const success = (
      await events(await generate({ ...request, runId: crypto.randomUUID() }))
    ).at(-1);
    expect(success.phase).toBe('completed');
    const { data } = await admin
      .from('ai_credit_transactions')
      .select('generation_run_id,delta')
      .eq('wedding_id', weddingId)
      .order('created_at')
      .throwOnError();
    expect(data).toEqual([
      { generation_run_id: request.runId, delta: -1 },
      { generation_run_id: request.runId, delta: 1 },
      { generation_run_id: success.runId, delta: -1 },
    ]);
  },
);

it.each([
  {
    prompt: 'fail-schema-validation',
    errorCode: 'schema_validation',
    errorDetail: { stage: 'director', fields: ['googleFonts'] },
  },
  {
    prompt: 'fail-unsafe-css',
    errorCode: 'unsafe_css',
    errorDetail: { stage: 'stylist', warningCodes: ['removed_declaration'] },
  },
  {
    prompt: 'fail-missing-styles',
    errorCode: 'missing_styles',
    errorDetail: {
      stage: 'stylist',
      missingGroups: ['Events', 'RSVP', 'Gifts', 'FAQ', 'States'],
    },
  },
  {
    prompt: 'fail-invalid-contrast',
    errorCode: 'invalid_contrast',
    errorDetail: {
      stage: 'stylist',
      violations: [
        { selector: '.tw-textarea', property: 'background', value: '#111' },
        { selector: '.tw-input', property: 'border', value: '#000' },
        { selector: 'custom_selector', property: 'content' },
      ],
    },
  },
  {
    prompt: 'fail-css-parse-error',
    errorCode: 'css_parse_error',
    errorDetail: {
      stage: 'stylist',
      location: 'Colon is expected at line 2, column 16',
    },
  },
])(
  'persists granular $errorCode and PII-free error_detail, emits structured log, refunds credit, and omits error_detail from client events',
  async ({ prompt, errorCode, errorDetail }) => {
    await login(true);
    const parent = await seedVersion();
    const errorLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const stream = await events(
        await generate({ parentVersionId: parent.id, prompt }),
      );
      const last = stream.at(-1);
      expect(last).toEqual({
        runId: last.runId,
        phase: 'failed',
        refunded: true,
        errorCode,
      });
      const polled = await (await reconnect(last.runId)).json();
      expect(polled).toEqual(last);
      expect(polled).not.toHaveProperty('errorDetail');
      expect(polled).not.toHaveProperty('error_detail');

      const { data: run } = await admin
        .from('generation_runs')
        .select(
          'status,error_code,error_detail,repair_retry_triggered,credit_refunded_at',
        )
        .eq('id', last.runId)
        .single()
        .throwOnError();
      expect(run).toEqual({
        status: 'failed',
        error_code: errorCode,
        error_detail: errorDetail,
        repair_retry_triggered: true,
        credit_refunded_at: expect.any(String),
      });

      const serializedDetail = JSON.stringify(run.error_detail);
      expect(serializedDetail).not.toMatch(
        /CanaryPartner|Alice|alice@example\.org|invalid\.example|hostile/,
      );

      const { data: wedding } = await admin
        .from('weddings')
        .select('starter_credits_remaining')
        .eq('id', weddingId)
        .single()
        .throwOnError();
      expect(wedding.starter_credits_remaining).toBe(1);

      const { data: ledger } = await admin
        .from('ai_credit_transactions')
        .select('delta')
        .eq('generation_run_id', last.runId)
        .order('delta')
        .throwOnError();
      expect(ledger).toEqual([{ delta: -1 }, { delta: 1 }]);

      const loggedEntries = errorLog.mock.calls
        .map(([entry]) => {
          try {
            return JSON.parse(String(entry));
          } catch {
            return null;
          }
        })
        .filter((entry) => entry?.event === 'generation_failed');
      expect(loggedEntries).toHaveLength(1);
      expect(loggedEntries[0]).toMatchObject({
        event: 'generation_failed',
        runId: last.runId,
        designId,
        errorCode,
        errorDetail,
        repairRetry: true,
      });
      expect(JSON.stringify(loggedEntries[0])).not.toMatch(
        /CanaryPartner|Alice|alice@example\.org|invalid\.example|hostile/,
      );
    } finally {
      errorLog.mockRestore();
    }
  },
);
