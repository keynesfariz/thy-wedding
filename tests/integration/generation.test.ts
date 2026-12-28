import { generatedCss, artDirection } from '../generated-style';
import { previewVersion, switchVersion } from '@/components/canvas/actions';
import { loadStudio } from '@/lib/designs/studio';
import { execFileSync } from 'node:child_process';
import { mockGemini } from '../mock-gemini';
import { once } from 'node:events';
import {
  afterAll,
  beforeAll,
  afterEach,
  beforeEach,
  it,
  expect,
  vi,
} from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { starterCss } from '@/lib/designs/starter';
import { POST } from '@/app/api/designs/[versionId]/generate/route';
import { GET } from '@/app/api/designs/[versionId]/runs/[runId]/route';

import { updateTag, revalidateTag } from 'next/cache';
import { saveManualVersion } from '@/components/canvas/save';
vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: vi.fn(),
}));
vi.mock('next/cache', () => ({
  io: vi.fn(),
  refresh: vi.fn(),
  updateTag: vi.fn(),
  revalidateTag: vi.fn(),
}));
const cookies = vi.hoisted(() => vi.fn());
vi.mock('next/headers', () => ({ cookies }));
const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});
const admin = createSupabaseAdminClient();
const weddingId = crypto.randomUUID();
const designId = crypto.randomUUID();
const users: string[] = [];
async function login(member: boolean, isAdmin = false) {
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email: crypto.randomUUID() + '@example.com',
  });
  if (error) throw error;
  const id = data.user.id;
  users.push(id);
  if (isAdmin) {
    const result = await admin.auth.admin.updateUserById(id, {
      app_metadata: { is_saas_admin: true },
    });
    if (result.error) throw result.error;
  }
  if (member)
    await admin
      .from('wedding_collaborators')
      .insert({ user_id: id, wedding_id: weddingId, role: 'editor' })
      .throwOnError();
  const client = await createSupabaseServerClient({
    getAll: () => [],
    setAll: (items) => {
      cookies.mockResolvedValue({ getAll: () => items });
    },
  });
  const signed = await client.auth.verifyOtp({
    type: 'email',
    token_hash: data.properties.hashed_token,
  });
  if (signed.error) throw signed.error;
  return id;
}
const calls: string[] = [];
const mock = mockGemini((payload, flash) => {
  calls.push(payload);
  if (flash)
    return payload.includes('change motif to batik')
      ? { ...artDirection, changes: ['motif'] }
      : artDirection;
  if (calls.length === 2) return { cssOverrides: starterCss };
  if (
    calls.length === 3 &&
    payload.includes('Missing styles for Events, RSVP, Gifts, FAQ')
  )
    return { cssOverrides: generatedCss };
  return {
    cssOverrides:
      generatedCss +
      '.tw-input{position:fixed;background:url(https://invalid.example/hostile)}',
  };
});
beforeAll(async () => {
  mock.listen(0, '127.0.0.1');
  await once(mock, 'listening');
  const address = mock.address();
  if (!address || typeof address === 'string')
    throw Error('mock server unavailable');
  vi.stubEnv(
    'GOOGLE_GENERATIVE_AI_BASE_URL',
    'http://127.0.0.1:' + address.port + '/v1beta',
  );
  vi.stubEnv('GOOGLE_GENERATIVE_AI_API_KEY', 'dummy');
  vi.stubEnv('UPSTASH_REDIS_REST_URL', '');
});
afterAll(async () => {
  mock.close();
  vi.unstubAllEnvs();
});
beforeEach(async () => {
  calls.length = 0;
  await admin
    .from('weddings')
    .insert({
      id: weddingId,
      slug: 'generation-' + weddingId,
      starter_credits_remaining: 1,
      partners: [{ name: 'CanaryPartner' }],
    })
    .throwOnError();
  await admin
    .from('designs')
    .insert({
      id: designId,
      wedding_id: weddingId,
      kind: 'community',
      name: 'Wedding',
    })
    .throwOnError();
});
afterEach(async () => {
  const { data } = await admin
    .from('generation_runs')
    .select('id')
    .eq('design_id', designId)
    .eq('status', 'running');
  for (const r of data ?? [])
    await admin.rpc('refund_generation_credit', {
      p_run_id: r.id,
      p_error_code: 'test_cleanup',
    });
  await admin.from('weddings').delete().eq('id', weddingId).throwOnError();
  for (const id of users.splice(0)) await admin.auth.admin.deleteUser(id);
});
function reserve(actor: string) {
  return admin
    .rpc('reserve_generation_credit', {
      p_design_id: designId,
      p_actor_user_id: actor,
    })
    .single();
}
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
function generate(input: object = {}, target = designId) {
  return POST(
    new Request('http://localhost/api/designs/' + target + '/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
    { params: Promise.resolve({ versionId: target }) },
  );
}
function reconnect(runId: string) {
  return GET(
    new Request('http://localhost/api/designs/' + designId + '/runs/' + runId),
    { params: Promise.resolve({ versionId: designId, runId }) },
  );
}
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

async function events(response: Response) {
  expect(response.status).toBe(200);
  return (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}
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
  expect(failure).toMatchObject({ phase: 'failed', refunded: true });
  expect(await (await reconnect(failure.runId)).json()).toEqual(failure);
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

async function seedVersion(target = designId) {
  const { data: parent } = await admin
    .from('design_versions')
    .insert({
      design_id: target,
      source: 'manual',
      version_number: 1,
      tokens_json: {},
      sanitized_css: '#tw-hero{padding:6px}',
      sanitizer_version: 'test',
    })
    .select('id')
    .single()
    .throwOnError();
  return parent;
}
it('branches twice from v1 as Collaborator and rechecks raw CSS and fonts without touching AI Credits', async () => {
  const actor = await login(true);
  const parent = await seedVersion();
  const draft = {
    designId,
    parentVersionId: parent.id,
    tokens: { '--tw-accent': '#123456' },
    googleFonts: ['Fraunces'],
    cssOverrides: starterCss + '#tw-hero{color:red;z-index:51}',
  };
  expect(await saveManualVersion(draft)).toBeNull();
  expect(await saveManualVersion(draft)).toBeNull();
  const { data: rows } = await admin
    .from('design_versions')
    .select(
      '*, designs!design_versions_design_id_fkey(current_version_id,weddings!designs_wedding_id_fkey(starter_credits_remaining))',
    )
    .eq('design_id', designId)
    .order('version_number')
    .throwOnError();
  expect(rows.map((v) => v.version_number)).toEqual([1, 2, 3]);
  expect(rows[0].sanitized_css).toBe('#tw-hero{padding:6px}');
  for (const row of rows.slice(1)) {
    expect(row).toMatchObject({
      created_by: actor,
      source: 'manual',
      parent_version_id: parent.id,
      raw_css: draft.cssOverrides,
      sanitizer_version: 'css-tree-v1',
      tokens_json: draft.tokens,
      designs: {
        current_version_id: rows[2].id,
        weddings: { starter_credits_remaining: 1 },
      },
    });
    expect(row.sanitized_css).toContain('--tw-accent:#123456');
    expect(row.sanitized_css).toContain('z-index:40');
    expect(row.google_fonts_json).toContain('Fraunces');
  }
  expect(
    (
      await admin
        .from('ai_credit_transactions')
        .select('id')
        .eq('actor_user_id', actor)
        .throwOnError()
    ).data,
  ).toEqual([]);
});

it('rejects signed-out saves, other accounts, forged CSS, invalid parents and direct RPC calls', async () => {
  const { id } = await seedVersion();
  const draft = {
    designId,
    parentVersionId: id,
    tokens: {},
    googleFonts: [],
    cssOverrides: starterCss,
  };
  cookies.mockResolvedValue({ getAll: () => [] });
  expect(await saveManualVersion(draft)).toBe('Design unavailable.');
  const stranger = await login(false);
  expect(await saveManualVersion(draft)).toBe('Design unavailable.');
  const args = {
    p_actor_id: stranger,
    p_parent_id: id,
    p_design_id: designId,
    p_style: {},
  };
  expect((await admin.rpc('save_manual_version', args)).error?.code).toBe(
    '42501',
  );
  const actor = await login(true);
  const db = await createSupabaseServerClient();
  expect(
    (await db.rpc('save_manual_version', { ...args, p_actor_id: actor })).error,
  ).toBeTruthy();
  expect(await saveManualVersion({ ...draft, cssOverrides: 'body{}' })).toMatch(
    /ten valid/,
  );
  expect(
    await saveManualVersion({ ...draft, parentVersionId: crypto.randomUUID() }),
  ).toMatch(/Could not save/);
  expect(
    await saveManualVersion({
      ...draft,
      cssOverrides:
        starterCss + '#tw-hero{color:red;background:url(https://example.com)}',
    }),
  ).toMatch(/CSS/);
  expect(
    await saveManualVersion({ ...draft, googleFonts: ['Unknown'] }),
  ).toMatch(/font/i);
  const forged = { ...draft, sanitizedCss: 'body{position:fixed}' };
  expect(await saveManualVersion(forged)).toBe('Invalid Design Version.');
  expect(
    (
      await admin
        .from('design_versions')
        .select('id')
        .eq('design_id', designId)
        .throwOnError()
    ).data,
  ).toEqual([{ id }]);
});

it('stops at 50 immutable versions when two manual saves race for the last slot', async () => {
  await login(true);
  const { id } = await seedVersion();
  await admin
    .from('design_versions')
    .insert(
      Array.from({ length: 48 }, (_, i) => ({
        design_id: designId,
        source: 'manual',
        version_number: i + 2,
        tokens_json: {},
        sanitized_css: starterCss,
        sanitizer_version: 'test',
      })),
    )
    .throwOnError();
  const draft = {
    designId,
    parentVersionId: id,
    tokens: {},
    googleFonts: [],
    cssOverrides: starterCss,
  };
  const results = await Promise.all([
    saveManualVersion(draft),
    saveManualVersion(draft),
  ]);
  expect(results).toContain(null);
  expect(results).toContain('This Design has reached the 50-version limit.');
  const { data } = await admin
    .from('design_versions')
    .select('id,designs!design_versions_design_id_fkey(current_version_id)')
    .eq('design_id', designId)
    .eq('version_number', 50)
    .single()
    .throwOnError();
  expect(data.designs?.current_version_id).toBe(data.id);
});
it('restricts Studio editing to SaaS Admins and keeps published Studio selection isolated from working edits', async () => {
  const studio = crypto.randomUUID();
  await admin
    .from('designs')
    .insert({ id: studio, kind: 'studio', name: 'Studio' })
    .throwOnError();
  try {
    const { id } = await seedVersion(studio);
    await admin
      .from('designs')
      .update({
        current_version_id: id,
        studio_published: true,
        studio_published_version_id: id,
      })
      .eq('id', studio)
      .throwOnError();
    const draft = {
      designId: studio,
      parentVersionId: id,
      tokens: {},
      googleFonts: [],
      cssOverrides: starterCss,
    };
    await login(true);
    const target = { weddingId: null, designId: studio, versionId: id };
    expect(await previewVersion(target)).toBeNull();
    expect(await switchVersion(target)).toBeTruthy();
    expect(await saveManualVersion(draft)).toBe('Design unavailable.');
    await login(false, true);
    vi.mocked(updateTag).mockClear();
    vi.mocked(revalidateTag).mockClear();
    expect(await saveManualVersion(draft)).toBeNull();
    const { data: manual } = await admin
      .from('design_versions')
      .select('id')
      .eq('design_id', studio)
      .eq('source', 'manual')
      .eq('version_number', 2)
      .single()
      .throwOnError();
    expect(updateTag).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
    const result = (
      await events(
        await generate(
          {
            prompt:
              'Floral /wedding/other?invite=OtherToken31 invite=StudioCode99',
          },
          studio,
        ),
      )
    ).at(-1);
    expect(result.phase).toBe('completed');
    const session = await createSupabaseServerClient();
    const forged = await session
      .from('generation_runs')
      .update({ phase: 'failed' })
      .eq('id', result.runId)
      .select('id');
    expect(forged.data).toEqual([]);
    expect(
      (
        await admin
          .from('ai_credit_transactions')
          .select('id')
          .eq('generation_run_id', result.runId)
          .throwOnError()
      ).data,
    ).toEqual([]);
    expect((await generate({ parentVersionId: id }, studio)).status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
    expect(await previewVersion(target)).toMatchObject({ id });
    expect(await switchVersion(target)).toBeNull();
    expect(updateTag).not.toHaveBeenCalled();
    const { data: designRow } = await admin
      .from('designs')
      .select('current_version_id, studio_published_version_id')
      .eq('id', studio)
      .single()
      .throwOnError();
    expect(designRow.current_version_id).toBe(id);
    expect(designRow.studio_published_version_id).toBe(id);
    for (const call of calls)
      expect(call).not.toMatch(/OtherToken31|StudioCode99/);
    expect(manual.id).not.toBe(id);
  } finally {
    await admin.from('designs').delete().eq('id', studio).throwOnError();
  }
});

it('redacts known partner and Guest names, tokens and contacts on direct POST before either Gemini request', async () => {
  await login(true);
  await admin
    .from('guests')
    .insert({
      wedding_id: weddingId,
      display_name: 'Private GuestName',
      rsvp_token: 'ABCdef123456',
    })
    .throwOnError();
  const response = await events(
    await generate({
      prompt:
        'Floral for CANARYpartner with GuestName +628125551212 ABCdef123456 #CanaryPartnerAndGuestName',
    }),
  );
  expect(response.at(-1).phase).toBe('completed');
  expect(calls.join('')).toContain('Floral');
  expect(calls.join('')).not.toMatch(
    /CanaryPartner|GuestName|628125551212|ABCdef123456/i,
  );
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

it('keeps color and cultural language when the same words also identify Guests', async () => {
  await login(true);
  await admin
    .from('guests')
    .insert({
      wedding_id: weddingId,
      display_name: 'Rose Sage Gold Ivory',
      rsvp_token: 'RoseSage1234',
    })
    .throwOnError();
  const response = await events(
    await generate({
      prompt:
        'For Rose and Sage, invite Gold & Ivory. Gunakan batik kawung Jawa dengan palet Rose, Sage, Gold and Ivory. Use a palette of Rose, Sage, Gold and Ivory. Gunakan palet warna Rose, Sage, Gold dan Ivory. RoseSage1234 /wedding/other?invite=OtherToken31 invite=StudioCode99',
    }),
  );
  expect(response.at(-1).phase).toBe('completed');
  for (const call of calls) {
    expect(call).toContain('palet Rose, Sage, Gold and Ivory');
    expect(call).toContain('palette of Rose, Sage, Gold and Ivory');
    expect(call).toContain('palet warna Rose, Sage, Gold dan Ivory');
    expect(call).not.toMatch(/OtherToken31|StudioCode99/);
  }
  expect(calls[0]).not.toMatch(
    /For Rose|and Sage|invite Gold|& Ivory|RoseSage1234/,
  );
  const { data } = await admin
    .from('design_versions')
    .select('prompt_summary')
    .eq('design_id', designId)
    .single()
    .throwOnError();
  expect(data.prompt_summary).toContain(
    'batik kawung jawa rose sage gold ivory',
  );
});

it('validates unsaved preview overrides before charging and uses the saved working parent for a targeted revision', async () => {
  await login(true);
  const { id } = await seedVersion();
  await admin
    .from('designs')
    .update({ current_version_id: id })
    .eq('id', designId)
    .throwOnError();
  const preview = {
    themeConfig: {
      hero: 'editorial-arch',
      header: 'minimal-rule',
      nav: 'bar',
      cards: 'framed',
      motif: 'none',
      motion: 'editorial',
    },
    googleFonts: ['Fraunces', 'Inter', 'Pinyon Script'],
    tokens: { '--tw-radius': '23px', '--tw-accent': 'rgb(33,73,53)' },
    cssOverrides:
      starterCss +
      '/* CanaryPartner */#tw-hero{letter-spacing:3px;content:"CanaryPartner"}',
  };
  const request = {
    parentVersionId: id,
    prompt: 'More romantic, change motif to batik',
    preview,
  };
  for (const invalid of [
    { themeConfig: { hero: 'invalid' } },
    { googleFonts: ['CanaryPartner'] },
    { cssOverrides: starterCss + '#tw-hero{background:url(https://private)}' },
    { sanitizedCss: 'forged' },
  ]) {
    expect(
      (await generate({ ...request, preview: { ...preview, ...invalid } }))
        .status,
    ).toBe(400);
  }
  expect(calls).toHaveLength(0);
  const response = await events(await generate(request));
  expect(response.at(-1).phase).toBe('completed');
  for (const call of calls) {
    expect(call).toContain('padding:6px');
    expect(call).toContain('letter-spacing:3px');
    expect(call).toContain('Fraunces');
    expect(call).not.toMatch(/CanaryPartner|private/);
  }
  const { data } = await admin
    .from('design_versions')
    .select(
      'id,source,parent_version_id,theme_config_json,tokens_json,google_fonts_json,sanitized_css,raw_css',
    )
    .eq('design_id', designId)
    .order('version_number')
    .throwOnError();
  expect(data).toMatchObject([
    { id },
    {
      source: 'ai',
      parent_version_id: id,
      theme_config_json: { ...preview.themeConfig, motif: 'batik-border' },
      sanitized_css: expect.stringContaining('letter-spacing:3px'),
      raw_css: expect.stringContaining('letter-spacing:3px'),
      tokens_json: {
        ...preview.tokens,
        '--tw-accent': '#214935',
        '--tw-font-display': 'Fraunces',
      },
      google_fonts_json: preview.googleFonts,
    },
  ]);
  const reopened = await loadStudio(weddingId, designId);
  expect(reopened.working.sanitizedCss).toContain('letter-spacing:3px');
  expect(reopened.working.tokens['--tw-accent']).toBe('#214935');
  expect(reopened.working.sanitizedCss).not.toMatch(/CanaryPartner/);
});

it('distinguishes identifying names from the same colors when revising decorative details', async () => {
  await login(true);
  await admin
    .from('guests')
    .insert({
      wedding_id: weddingId,
      display_name: 'Rose Guestname',
      rsvp_token: 'SECRET123abc',
    })
    .throwOnError();
  await events(
    await generate({
      prompt:
        'Use Rose Guestname for the label. Add Rose Gold lines. Code:SECRET123abcXYZ',
    }),
  );
  expect(calls[0]).not.toMatch(/Use Rose|Guestname|SECRET123abc/);
  expect(calls[0]).toContain('Rose Gold lines');
});
