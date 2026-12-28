import {
  cookies,
  admin,
  weddingId,
  designId,
  login,
  calls,
  generate,
  events,
  seedVersion,
} from './generation-fixture';
import { expect, it, vi } from 'vitest';
import { previewVersion, switchVersion } from '@/components/canvas/actions';
import { loadStudio } from '@/lib/designs/studio';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { starterCss } from '@/lib/designs/starter';
import { updateTag, revalidateTag } from 'next/cache';
import { saveManualVersion } from '@/components/canvas/save';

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
