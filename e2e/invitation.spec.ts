import { recordApiResponse } from './diagnostics';
import { test, designs } from './invitation';
import { inspectStyles } from './styles';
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
      return {
        design: sheets.some((sheet) =>
          sheet.href?.endsWith('/api/designs/' + version + '/style.css'),
        ),
        container: local.some((sheet) =>
          Array.from(sheet.cssRules).some((rule) =>
            rule.cssText.startsWith('@container tw-page'),
          ),
        ),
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
  switch (path) {
    case '':
      await expect(page.getByText('Congratulations!')).toBeVisible();
      await checkMap(page);
      break;
    case '/events':
      await checkMap(page);
      await expect(page.getByText('Garden attire')).toBeVisible();
      await page.getByRole('tab', { name: /Secret dinner/ }).click();
      await expect(page.getByText('Evening attire')).toBeVisible();
      await expect(
        page
          .getByRole('tab', { name: /Secret dinner/ })
          .locator('.tw-occasion-tab-meta'),
      ).toBeInViewport({ ratio: 0.99 });
      break;
    case '/rsvp':
      await expect(page.locator('.tw-rsvp-form')).toContainText('Guest Ada');
      await expect(page.locator('.tw-rsvp-form')).toContainText(
        'Secret dinner',
      );
      break;
    case '/gifts':
      await expect(page.getByText('12345678')).toBeVisible();
      await expect(page.getByText('Suitcase')).toBeVisible();
      await page.getByRole('button', { name: 'Kitchen' }).click();
      await expect(page.getByText('Kettle')).toBeVisible();
      await expect(page.getByText('Suitcase')).toBeHidden();
      break;
    case '/faq':
      await expect(page.getByText('General details?')).toBeVisible();
      await page.getByRole('button', { name: /Secret dinner details/ }).click();
      await expect(page.getByText('Secret dinner answer')).toBeVisible();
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
