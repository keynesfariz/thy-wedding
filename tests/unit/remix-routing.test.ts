import { describe, expect, it } from 'vitest';
import { destination } from '@/lib/auth/redirect';
import {
  buildGalleryRemixLoginUrl,
  buildNewWeddingRemixUrl,
  isRemixTriggerParam,
} from '@/lib/gallery/remix';

const DESIGN_ID = '01950000-0000-7000-8000-000000000001';

describe('Gallery remix URL helpers', () => {
  it('builds safe login and new-wedding remix handoff URLs', () => {
    expect(buildGalleryRemixLoginUrl(DESIGN_ID)).toBe(
      `/login?next=${encodeURIComponent(`/gallery/${DESIGN_ID}?remix=1`)}`,
    );
    expect(buildNewWeddingRemixUrl(DESIGN_ID)).toBe(
      `/dashboard/new?remix=${DESIGN_ID}`,
    );
  });

  it('recognizes both ?remix=1 and ?action=remix triggers', () => {
    expect(isRemixTriggerParam({ remix: '1' })).toBe(true);
    expect(isRemixTriggerParam({ action: 'remix' })).toBe(true);
    expect(isRemixTriggerParam({ remix: ['1'] })).toBe(true);
    expect(isRemixTriggerParam({ action: ['remix'] })).toBe(true);
    expect(isRemixTriggerParam({ remix: '0' })).toBe(false);
    expect(isRemixTriggerParam({ action: 'preview' })).toBe(false);
    expect(isRemixTriggerParam({})).toBe(false);
  });
});

describe('Auth-preserving remix routing in destination()', () => {
  it('routes first-time users from /gallery/<uuid>?remix=1 to /onboarding?remix=<uuid>', () => {
    const params = new URLSearchParams({
      next: `/gallery/${DESIGN_ID}?remix=1`,
    });
    expect(destination(params, true)).toBe(`/onboarding?remix=${DESIGN_ID}`);
  });

  it('routes first-time users from /gallery/<uuid>?action=remix to /onboarding?remix=<uuid>', () => {
    const params = new URLSearchParams({
      next: `/gallery/${DESIGN_ID}?action=remix`,
    });
    expect(destination(params, true)).toBe(`/onboarding?remix=${DESIGN_ID}`);
  });

  it('returns returning users to /gallery/<uuid>?remix=1 or ?action=remix to auto-open picker', () => {
    const remixParams = new URLSearchParams({
      next: `/gallery/${DESIGN_ID}?remix=1`,
    });
    expect(destination(remixParams, false)).toBe(
      `/gallery/${DESIGN_ID}?remix=1`,
    );

    const actionParams = new URLSearchParams({
      next: `/gallery/${DESIGN_ID}?action=remix`,
    });
    expect(destination(actionParams, false)).toBe(
      `/gallery/${DESIGN_ID}?action=remix`,
    );
  });

  it('does not copy ?remix=1 flag to /onboarding when gallery path is not a valid UUID', () => {
    const params = new URLSearchParams({
      next: '/gallery/not-a-uuid?remix=1',
    });
    expect(destination(params, true)).toBe('/onboarding');
  });

  it.each([
    '//evil.org/gallery/01950000-0000-7000-8000-000000000001?remix=1',
    'https://evil.org/gallery/01950000-0000-7000-8000-000000000001?remix=1',
    '/\\evil.org?remix=1',
  ])('rejects open redirect %s for both new and returning users', (next) => {
    expect(destination(new URLSearchParams({ next }), false)).toBe(
      '/dashboard',
    );
    expect(destination(new URLSearchParams({ next }), true)).toBe(
      '/onboarding',
    );
  });
});
