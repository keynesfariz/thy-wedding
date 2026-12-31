import { recordApiResponse } from './diagnostics';
import { test, designs } from './invitation';
import { inspectStyles } from './styles';
import { createSupabaseAdminClient } from '../lib/supabase/admin';
import { defaultTokens } from '../lib/designs/tokens';
import { expect, type Page } from '@playwright/test';

async function logo(page: Page, slot: string, design: number) {
  const root = page.locator('.tw-logo--' + slot + ':visible');
  await expect(root).toBeVisible();
  if (design === 2) {
    await expect(root.locator('.tw-monogram')).toHaveText('A&L');
    if (slot === 'nav')
      expect(
        await root.locator('.tw-monogram-inner').evaluate((el) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return (
            range.getClientRects().length === 1 &&
            range.getBoundingClientRect().width <= el.parentElement!.clientWidth
          );
        }),
      ).toBe(true);
  } else if (design === 1)
    await expect(root.locator('.tw-logo-mask')).toHaveCSS(
      'mask-image',
      /rings\.svg/,
    );
  else {
    const image = root.locator('img');
    await expect(image).toHaveAttribute('src', /rings\.svg$/);
    await image.scrollIntoViewIfNeeded();
    await expect
      .poll(() =>
        image.evaluate((img) => (img as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
  }
}

async function layout(page: Page, version: string, invite: string) {
  await expect(page).toHaveTitle('Ari & Lee');
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Ari & Lee',
  );
  for (const value of await page
    .locator('meta[property^="og:"]')
    .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')))) {
    expect(value).not.toMatch(/Guest Ada|Sentinel/);
    expect(value).not.toContain(invite);
  }
  expect(await inspectStyles(page)).toMatchObject({
    hasSaasRules: false,
    hasSaasTokens: false,
  });
  const root = page.locator('.tw-invitation-root:visible');
  await expect(root).toHaveCSS('container-name', 'tw-page');
  expect(
    await root.evaluate((element, version) => {
      const style = getComputedStyle(element);
      const sheets = Array.from(document.styleSheets);
      const local = sheets.filter(
        (sheet) => !sheet.href || sheet.href.startsWith(location.origin),
      );
      const hasContainerRule = (rules: CSSRuleList): boolean =>
        Array.from(rules).some(
          (rule) =>
            rule.cssText.startsWith('@container tw-page') ||
            ('cssRules' in rule &&
              hasContainerRule((rule as CSSGroupingRule).cssRules)),
        );
      return {
        design: sheets.some((sheet) =>
          sheet.href?.endsWith('/api/designs/' + version + '/style.css'),
        ),
        container: local.some((sheet) => hasContainerRule(sheet.cssRules)),
        color: style.getPropertyValue('--tw-color').trim(),
        overflow: [document.documentElement, element].some(
          (el) => el.scrollWidth > el.clientWidth,
        ),
      };
    }, version),
  ).toEqual({
    design: true,
    container: true,
    color: expect.stringMatching(/^#/),
    overflow: false,
  });
}

async function checkMap(page: Page) {
  const map = page.locator('.tw-venue-map:visible');
  await expect(map.locator('.leaflet-tile-loaded').first()).toBeVisible();
  await map.evaluate((el) =>
    el.scrollIntoView({ block: 'start', behavior: 'instant' }),
  );
  expect(
    await page.locator('#tw-nav:visible').evaluate((nav) => {
      const { x, y, width, height } = nav.getBoundingClientRect();
      return nav.contains(
        document.elementFromPoint(x + width / 2, y + height / 2),
      );
    }),
  ).toBe(true);
}
async function interactions(page: Page, path: string) {
  const root = page.locator('.tw-invitation-root:visible');
  switch (path) {
    case '':
      await expect(root.getByText('Congratulations!')).toBeVisible();
      await checkMap(page);
      break;
    case '/events':
      await checkMap(page);
      await expect(root.getByText('Garden attire')).toBeVisible();
      await root.getByRole('tab', { name: /Secret dinner/ }).click();
      await expect(root.getByText('Evening attire')).toBeVisible();
      await expect(
        root
          .getByRole('tab', { name: /Secret dinner/ })
          .locator('.tw-occasion-tab-meta'),
      ).toBeInViewport({ ratio: 0.99 });
      break;
    case '/rsvp':
      await expect(root.locator('.tw-rsvp-form')).toContainText('Guest Ada');
      await expect(root.locator('.tw-rsvp-form')).toContainText(
        'Secret dinner',
      );
      break;
    case '/gifts':
      await expect(root.getByText('12345678')).toBeVisible();
      await expect(root.getByText('Suitcase')).toBeVisible();
      await root.getByRole('button', { name: 'Kitchen' }).click();
      await expect(root.getByText('Kettle')).toBeVisible();
      await expect(root.getByText('Suitcase')).toBeHidden();
      break;
    case '/faq':
      await expect(root.getByText('General details?')).toBeVisible();
      await root.getByRole('button', { name: /Secret dinner details/ }).click();
      await expect(root.getByText('Secret dinner answer')).toBeVisible();
  }
}

const routes = ['', '/events', '/rsvp', '/gifts', '/faq'];
for (const [design, name] of designs.entries()) {
  for (const viewport of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test.describe(name + ' ' + viewport.width, () => {
      test.use({ design, viewport });
      test('Journey 7', async ({
        page,
        invitation: { home, version, invite },
      }) => {
        const query = '?invite=' + invite + '&to=Sentinel';
        const url = (path: string) => home + path + query;
        await page.goto(url('/events'));
        await expect(
          page.getByRole('tab', { name: /Secret dinner/ }),
        ).toBeVisible();
        await expect(page.locator('#tw-cover')).toHaveCount(0);
        await page.goto(url(''));
        await expect(page.locator('.tw-cover-guest-name:visible')).toHaveText(
          'Guest Ada',
        );
        await logo(page, 'cover', design);
        await page.getByRole('button', { name: 'Open Invitation' }).click();
        await expect(page.locator('#tw-cover:visible')).toHaveCount(0);
        await page.reload();
        const nav = page.locator('#tw-nav:visible');
        const toggle = nav.getByRole('button');
        for (const [index, path] of routes.entries()) {
          const active = nav.locator('[aria-current="page"]');
          await expect(active).toHaveAttribute('href', url(path));
          await expect(active).toHaveCSS('text-decoration-line', 'none');
          await expect(page.locator('#tw-cover:visible')).toHaveCount(0);
          await layout(page, version, invite);
          await logo(page, 'nav', design);
          await logo(page, 'footer', design);
          if (!path) await logo(page, 'hero', design);
          await interactions(page, path);
          if (viewport.width === 390) {
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
            await toggle.click();
          }
          const next = url(routes[(index + 1) % routes.length]);
          await nav.locator('.tw-nav-link[href="' + next + '"]').click();
          await expect(page).toHaveURL(next);
        }
        await expect(page.locator('.tw-wishes:visible')).toBeVisible();
        await expect(page.locator('#tw-cover:visible')).toHaveCount(0);
        await page.getByRole('button', { name: 'Sunset' }).click();
        await expect(
          page.getByRole('dialog', { name: 'Sunset' }),
        ).toBeVisible();
        await page.goBack();
        await expect(page).toHaveURL(url('/faq'));
        await page.goForward();
        await expect(page).toHaveURL(url(''));
        await expect(
          page.getByRole('button', { name: 'Sunset' }),
        ).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        if (viewport.width === 390) {
          await toggle.click();
          await expect(toggle).toHaveAttribute('aria-expanded', 'true');
          await page.goBack();
          await expect(page).toHaveURL(url('/faq'));
          await page.goForward();
          await expect(page).toHaveURL(url(''));
          await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        }
      });
    });
  }
}

test('Public HTML and RSC stay anonymous after a personalized visit', async ({
  request,
  invitation: { home, invite },
}) => {
  const url = home + '/faq';
  const personalized = await request.get(
    url + '?invite=' + invite + '&to=Sentinel',
  );
  const content = await personalized.text();
  expect(content).toContain('Secret dinner');
  expect(content).not.toContain('Hidden brunch');
  // Next encodes route groups as base64url in segment prefetch requests.
  const group = Buffer.from('(public-wedding)').toString('base64url');
  const variants: Record<string, string>[] = [
    {},
    { RSC: '1' },
    {
      RSC: '1',
      'Next-Router-Prefetch': '1',
      'Next-Router-Segment-Prefetch': `/!${group}/wedding/$d$slug/faq/__PAGE__`,
    },
  ];
  for (const headers of variants) {
    const response = await request.get(url, { headers });
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('General details?');
    expect(body).not.toMatch(/Secret dinner|Hidden brunch|Guest Ada|Sentinel/);
    expect(body).not.toContain(invite);
  }

  for (const segment of ['', '/_full']) {
    const headers: Record<string, string> = {
      RSC: '1',
      'Next-Router-Prefetch': '1',
    };
    if (segment) headers['Next-Router-Segment-Prefetch'] = segment;
    const response = await request.get(url, { headers });
    expect(response.status()).toBe(204);
    expect(response.headers()['cache-control']).toContain('no-store');
    expect(await response.text()).toBe('');
  }
});

test('Unknown, unpublished and inaccessible invitation pages return HTTP 404', async ({
  request,
  invitation,
}) => {
  for (const base of [
    '/wedding/' + crypto.randomUUID(),
    invitation.draft,
    invitation.unpublished,
    invitation.limited,
  ]) {
    for (const suffix of ['', '/events', '/rsvp', '/gifts', '/faq']) {
      const response = await request.get(base + suffix);
      expect(response.status(), base + suffix).toBe(
        base === invitation.limited && !suffix ? 200 : 404,
      );
    }
  }
});

test('Root Proxy emits Referrer-Policy and query-gated X-Robots-Tag headers on live HTTP responses', async ({
  request,
  invitation,
}) => {
  const publicWedding = await request
    .get(invitation.home)
    .then(recordApiResponse);
  expect(publicWedding.status()).toBe(200);
  expect(publicWedding.headers()['referrer-policy']).toBe('no-referrer');
  expect(publicWedding.headers()['x-robots-tag']).toBeUndefined();

  const inviteWedding = await request
    .get(invitation.home + '/events?invite=' + invitation.invite)
    .then(recordApiResponse);
  expect(inviteWedding.status()).toBe(200);
  expect(inviteWedding.headers()['referrer-policy']).toBe('no-referrer');
  expect(inviteWedding.headers()['x-robots-tag']).toBe('noindex, nofollow');

  const personalizedWedding = await request
    .get(invitation.home + '?to=Budi')
    .then(recordApiResponse);
  expect(personalizedWedding.status()).toBe(200);
  expect(personalizedWedding.headers()['referrer-policy']).toBe('no-referrer');
  expect(personalizedWedding.headers()['x-robots-tag']).toBe(
    'noindex, nofollow',
  );

  const saasRoot = await request.get('/').then(recordApiResponse);
  expect(saasRoot.status()).toBe(200);
  expect(saasRoot.headers()['referrer-policy']).not.toBe('no-referrer');
  expect(saasRoot.headers()['x-robots-tag']).toBeUndefined();
});

test('Navigating between wedding pages keeps the invitation shell mounted without full reload', async ({
  page,
  invitation: { home },
}) => {
  let fullLoads = 0;
  await page.goto(home);
  const openBtn = page.getByRole('button', { name: 'Open Invitation' });
  await expect(openBtn).toBeVisible();
  await openBtn.click();
  await expect(page.locator('#tw-cover:visible')).toHaveCount(0);

  page.on('load', () => {
    fullLoads += 1;
  });

  await page.evaluate(() => {
    const w = window as unknown as {
      __softNavSentinel: string;
      __navDisappearCount: number;
      __blankLoadingCount: number;
      __navRef: Element | null;
      __navRemounted: boolean;
    };
    w.__softNavSentinel = 'alive';
    w.__navDisappearCount = 0;
    w.__blankLoadingCount = 0;
    w.__navRef = document.querySelector('#tw-nav');
    w.__navRemounted = false;

    const observer = new MutationObserver(() => {
      const visibleNavs = Array.from(
        document.querySelectorAll('#tw-nav'),
      ).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      if (visibleNavs.length === 0) w.__navDisappearCount += 1;
      if (document.querySelector('main[aria-busy="true"]')) {
        w.__blankLoadingCount += 1;
      }
      if (w.__navRef && !w.__navRef.isConnected) w.__navRemounted = true;
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['style', 'class', 'hidden'],
    });
  });

  const nav = page.locator('#tw-nav:visible');
  for (const sub of ['/events', '/rsvp', '/gifts', '/faq']) {
    const target = home + sub;
    await nav.locator(`.tw-nav-link[href="${target}"]`).click();
    await expect(page).toHaveURL(target);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute(
      'href',
      target,
    );

    await nav.locator(`.tw-nav-link[href="${home}"]`).click();
    await expect(page).toHaveURL(home);
    await expect(nav.locator('[aria-current="page"]')).toHaveAttribute(
      'href',
      home,
    );
  }

  const state = await page.evaluate(() => {
    const w = window as unknown as {
      __softNavSentinel: string;
      __navDisappearCount: number;
      __blankLoadingCount: number;
      __navRemounted: boolean;
    };
    return {
      sentinel: w.__softNavSentinel,
      navDisappearCount: w.__navDisappearCount,
      blankLoadingCount: w.__blankLoadingCount,
      navRemounted: w.__navRemounted,
    };
  });
  expect(fullLoads).toBe(0);
  expect(state).toEqual({
    sentinel: 'alive',
    navDisappearCount: 0,
    blankLoadingCount: 0,
    navRemounted: false,
  });
});

async function assertBasePage(page: Page, path: string, expectedBg: string) {
  const root = page.locator('.tw-invitation-root:visible');
  await expect(root).toBeVisible();
  const metrics = await root.evaluate((element, tokens) => {
    const style = getComputedStyle(element);
    const resolved = Object.fromEntries(
      tokens.map((key) => [key, style.getPropertyValue(key).trim()]),
    );
    return {
      resolved,
      bg: style.backgroundColor,
      overflow: [document.documentElement, element].some(
        (el) => el.scrollWidth > el.clientWidth,
      ),
    };
  }, Object.keys(defaultTokens));
  for (const key of Object.keys(defaultTokens)) {
    expect(metrics.resolved[key], key).not.toBe('');
  }
  expect(metrics.bg).toBe(expectedBg);
  expect(metrics.overflow).toBe(false);
  await interactions(page, path);
}

async function verifyBaseLayerVariant(
  page: Page,
  home: string,
  invite: string,
  variant: {
    summary: string;
    tokens: Record<string, string>;
    css: string;
    expectedBg: string;
  },
) {
  const db = createSupabaseAdminClient();
  const weddingId = home.replace('/wedding/', '');
  const designId = crypto.randomUUID();
  const versionId = crypto.randomUUID();

  await db
    .from('designs')
    .insert({
      id: designId,
      wedding_id: weddingId,
      kind: 'community',
      name: variant.summary,
    })
    .throwOnError();
  await db
    .from('design_versions')
    .insert({
      id: versionId,
      design_id: designId,
      version_number: 1,
      source: 'manual',
      summary: variant.summary,
      tokens_json: variant.tokens,
      google_fonts_json: [],
      sanitized_css: variant.css,
      sanitizer_version: '1',
    })
    .throwOnError();

  try {
    await db
      .from('weddings')
      .update({
        published_design_version_id: versionId,
        opening_cover_enabled: false,
      })
      .eq('id', weddingId)
      .throwOnError();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const viewport of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const path of routes) {
        await page.goto(home + path + '?invite=' + invite);
        await assertBasePage(page, path, variant.expectedBg);
      }
    }
  } finally {
    // Stop link prefetches before unpublishing and deleting the temporary design.
    if (!page.isClosed()) await page.close();
    await db
      .from('weddings')
      .update({ published_design_version_id: null })
      .eq('id', weddingId);
    await db.from('designs').delete().eq('id', designId);
  }
}

test('Zero-override Design Version renders all five pages cleanly across viewports', async ({
  page,
  invitation: { home, invite },
}) => {
  await verifyBaseLayerVariant(page, home, invite, {
    summary: 'Zero custom CSS',
    tokens: {},
    css: '',
    expectedBg: 'rgb(250, 247, 241)',
  });
});

test('Dark-palette token-only Design Version renders all five pages cleanly across viewports', async ({
  page,
  invitation: { home, invite },
}) => {
  await verifyBaseLayerVariant(page, home, invite, {
    summary: 'Dark tokens only',
    tokens: {
      '--tw-bg': '#12151f',
      '--tw-surface': '#1b2030',
      '--tw-ink': '#f5f1e8',
      '--tw-ink-muted': '#c4bfb2',
      '--tw-accent': '#d4af6a',
      '--tw-accent-ink': '#12151f',
      '--tw-border': '#31384d',
    },
    css: '.tw-invitation-root{--tw-bg:#12151f;--tw-surface:#1b2030;--tw-ink:#f5f1e8;--tw-ink-muted:#c4bfb2;--tw-accent:#d4af6a;--tw-accent-ink:#12151f;--tw-border:#31384d}',
    expectedBg: 'rgb(18, 21, 31)',
  });
});

async function trackNavigationAnimations(page: Page, targetPath: string) {
  await page.evaluate(() => {
    const win = window as unknown as {
      __twAnimCleanup?: () => void;
      __twAnimCounts: {
        hero: number;
        reveal: number;
        vt: number;
        anims: string[];
      };
    };
    win.__twAnimCleanup?.();
    win.__twAnimCounts = { hero: 0, reveal: 0, vt: 0, anims: [] };
    const origVt =
      typeof document.startViewTransition === 'function'
        ? document.startViewTransition.bind(document)
        : null;
    if (origVt) {
      document.startViewTransition = (...args) => {
        win.__twAnimCounts.vt += 1;
        return origVt(...args);
      };
    }
    const onAnim = (event: AnimationEvent) => {
      const el = event.target as HTMLElement | null;
      win.__twAnimCounts.anims.push(
        `${event.animationName}:${el?.className ?? ''}`,
      );
      if (
        event.animationName === 'tw-hero-enter' &&
        el?.classList.contains('tw-page-hero-copy')
      ) {
        win.__twAnimCounts.hero += 1;
      }
    };
    document.addEventListener('animationstart', onAnim, true);
    const mo = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          const matches = node.matches('[data-tw-reveal="true"]')
            ? [node]
            : Array.from(node.querySelectorAll('[data-tw-reveal="true"]'));
          win.__twAnimCounts.reveal += matches.length;
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
    win.__twAnimCleanup = () => {
      document.removeEventListener('animationstart', onAnim, true);
      mo.disconnect();
      if (origVt) document.startViewTransition = origVt;
    };
  });

  await page.locator(`#tw-nav a[href$="${targetPath}"]`).first().click();
  await page.waitForURL(`**${targetPath}**`);
  const destination = targetPath.endsWith('/events')
    ? '#tw-occasions [data-tw-reveal]'
    : '#tw-rsvp .tw-page-hero-copy';
  await expect(
    page.locator(destination).filter({ visible: true }).first(),
  ).toBeVisible();
  // Keep observing for a full animation cycle after the destination mounts
  // so a delayed stream cannot hide duplicate starts.
  await page.waitForTimeout(800);

  return page.evaluate(() => {
    const win = window as unknown as {
      __twAnimCleanup?: () => void;
      __twAnimCounts: {
        hero: number;
        reveal: number;
        vt: number;
        anims: string[];
      };
    };
    win.__twAnimCleanup?.();
    return win.__twAnimCounts;
  });
}

test('Motion-enabled public navigation runs page reveal animations once without PPR remounts', async ({
  page,
  invitation: { home },
}) => {
  const db = createSupabaseAdminClient();
  const weddingId = home.replace('/wedding/', '');
  const designId = crypto.randomUUID();
  const versionId = crypto.randomUUID();

  await db
    .from('designs')
    .insert({
      id: designId,
      wedding_id: weddingId,
      kind: 'community',
      name: 'Motion single reveal',
    })
    .throwOnError();
  await db
    .from('design_versions')
    .insert({
      id: versionId,
      design_id: designId,
      version_number: 1,
      source: 'manual',
      summary: 'Editorial motion',
      tokens_json: {},
      google_fonts_json: [],
      theme_config_json: { motion: 'editorial' },
      sanitized_css: '',
      sanitizer_version: '1',
    })
    .throwOnError();

  try {
    await db
      .from('weddings')
      .update({
        published_design_version_id: versionId,
        opening_cover_enabled: false,
      })
      .eq('id', weddingId)
      .throwOnError();

    await page.goto(home, { waitUntil: 'networkidle' });
    const rsvpCounts = await trackNavigationAnimations(page, `${home}/rsvp`);
    expect(rsvpCounts.hero, JSON.stringify(rsvpCounts)).toBe(1);
    expect(
      rsvpCounts.anims.filter((a) => a.startsWith('tw-hero-enter:')),
      JSON.stringify(rsvpCounts),
    ).toHaveLength(1);

    const eventsCounts = await trackNavigationAnimations(
      page,
      `${home}/events`,
    );
    expect(eventsCounts.hero, JSON.stringify(eventsCounts)).toBe(1);
    expect(eventsCounts.reveal, JSON.stringify(eventsCounts)).toBe(1);
    expect(
      eventsCounts.anims.filter((a) => a.startsWith('tw-hero-enter:')),
      JSON.stringify(eventsCounts),
    ).toHaveLength(1);
    expect(
      eventsCounts.anims.filter((a) => a.startsWith('tw-hero-media-enter:')),
      JSON.stringify(eventsCounts),
    ).toHaveLength(1);
  } finally {
    if (!page.isClosed()) await page.close();
    await db
      .from('weddings')
      .update({ published_design_version_id: null })
      .eq('id', weddingId);
    await db.from('designs').delete().eq('id', designId);
  }
});
