import { generatedCss, artDirection } from '../generated-style';
import { execFileSync } from 'node:child_process';
import { mockGemini } from '../mock-gemini';
import { once } from 'node:events';
import { afterAll, beforeAll, afterEach, beforeEach, expect, vi } from 'vitest';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { starterCss } from '@/lib/designs/starter';
import { POST } from '@/app/api/designs/[versionId]/generate/route';
import { GET } from '@/app/api/designs/[versionId]/runs/[runId]/route';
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
const mockCookies = vi.hoisted(() => vi.fn());
vi.mock('next/headers', () => ({ cookies: mockCookies }));
export const cookies = mockCookies;
const local = JSON.parse(
  execFileSync('supabase', ['status', '-o', 'json'], { encoding: 'utf8' }),
);
Object.assign(process.env, {
  NEXT_PUBLIC_SUPABASE_URL: local.API_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY,
});
export const admin = createSupabaseAdminClient();
export const weddingId = crypto.randomUUID();
export const designId = crypto.randomUUID();
const users: string[] = [];
export async function login(member: boolean, isAdmin = false) {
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
function hardenedReply(payload: string, flash: boolean) {
  if (flash) {
    return payload.includes('valid corner radius in px')
      ? artDirection
      : {
          ...artDirection,
          changes: ['--tw-radius'],
          tokens: { ...artDirection.tokens, '--tw-radius': '9999px' },
        };
  }
  const hasFullFeedback = [
    '.tw-textarea',
    'background: #111',
    '.tw-input',
    'border: #000',
    '.tw-couple-names',
    'font-size: 4cqi',
  ].every((part) => payload.includes(part));
  if (hasFullFeedback) {
    return {
      cssOverrides:
        generatedCss +
        '.tw-couple-names{font-size:clamp(1.25rem, 4cqi, 3rem)}' +
        '.tw-story-card{z-index:80;made-up-property:value;padding:1rem}',
    };
  }
  return {
    cssOverrides:
      generatedCss +
      '.tw-textarea{background:#111}' +
      '.tw-input{border:#000}' +
      '.tw-couple-names{font-size:4cqi}',
  };
}

type MockOutput = Awaited<ReturnType<Parameters<typeof mockGemini>[0]>>;

const failureCases = new Map<string, (flash: boolean) => MockOutput>([
  [
    'fail-schema-validation',
    (flash) =>
      flash
        ? { ...artDirection, googleFonts: [] }
        : { cssOverrides: generatedCss },
  ],
  [
    'fail-unsafe-css',
    (flash) =>
      flash
        ? artDirection
        : {
            cssOverrides:
              generatedCss +
              '.tw-input{position:fixed;background:url(https://invalid.example/hostile)}',
          },
  ],
  [
    'fail-missing-styles',
    (flash) => (flash ? artDirection : { cssOverrides: starterCss }),
  ],
  [
    'fail-invalid-contrast',
    (flash) =>
      flash
        ? artDirection
        : {
            cssOverrides:
              generatedCss +
              '.tw-textarea{background:#111}' +
              '.tw-input{border:#000}' +
              '.tw-Alice{content:"alice@example.org"}',
          },
  ],
  [
    'fail-css-parse-error',
    (flash) =>
      flash ? artDirection : { cssOverrides: '\n#tw-hero{color Alice;}' },
  ],
]);

function failureReply(payload: string, flash: boolean) {
  for (const [marker, reply] of failureCases) {
    if (payload.includes(marker)) return reply(flash);
  }
  return null;
}

export const calls: string[] = [];
const mock = mockGemini((payload, flash) => {
  calls.push(payload);
  const failed = failureReply(payload, flash);
  if (failed) return failed;
  if (payload.includes('hardened pipeline recovery'))
    return hardenedReply(payload, flash);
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
export function reserve(actor: string) {
  return admin
    .rpc('reserve_generation_credit', {
      p_design_id: designId,
      p_actor_user_id: actor,
    })
    .single();
}
export function generate(input: object = {}, target = designId) {
  return POST(
    new Request('http://localhost/api/designs/' + target + '/generate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    }),
    { params: Promise.resolve({ versionId: target }) },
  );
}
export function reconnect(runId: string) {
  return GET(
    new Request('http://localhost/api/designs/' + designId + '/runs/' + runId),
    { params: Promise.resolve({ versionId: designId, runId }) },
  );
}
export async function events(response: Response) {
  expect(response.status).toBe(200);
  return (await response.text())
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
}
export async function seedVersion(target = designId) {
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
