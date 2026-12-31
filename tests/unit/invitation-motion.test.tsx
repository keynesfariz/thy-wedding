// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Activity } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { CanvasFrame } from '@/components/canvas/frame';
import {
  InvitationMotionProvider,
  MotionReveal,
  navTransitionTypes,
} from '@/components/invitation/motion';
import { InvitationShell } from '@/components/invitation/shell';
import { demoWedding } from '@/lib/designs/demo';
import { defaultThemeConfig } from '@/lib/designs/theme-config';

const variantsCss = readFileSync(
  join(process.cwd(), 'components/invitation/variants.css'),
  'utf8',
);

afterEach(() => {
  cleanup();
});

describe('curated motion CSS and CanvasFrame replay', () => {
  it('defines preset-driven motion rules, view transitions, and reduced-motion stillness in variants.css', () => {
    expect(variantsCss).toContain("[data-tw-motion='subtle']");
    expect(variantsCss).toContain("[data-tw-motion='editorial']");
    expect(variantsCss).toContain("[data-tw-motion='expressive']");
    expect(variantsCss).toContain("[data-tw-motion='none']");
    expect(variantsCss).toContain('prefers-reduced-motion: reduce');
    expect(variantsCss).toContain('::view-transition');
    expect(variantsCss).toContain('tw-nav-header');
    expect(variantsCss).toContain('tw-morph');
  });

  it('propagates replayKey into CanvasFrame srcDoc without relaxing sandbox or CSP', () => {
    const html = renderToStaticMarkup(
      <CanvasFrame
        wedding={demoWedding}
        demo
        page="home"
        baseCss={variantsCss}
        replayKey={3}
        style={{
          sanitizedCss: '',
          googleFonts: [],
          themeConfig: {
            hero: 'split',
            header: 'centered',
            cards: 'elevated',
            nav: 'bar',
            motif: 'none',
            motion: 'editorial',
          },
        }}
      />,
    );
    expect(html).toContain('sandbox=""');
    expect(html).toContain('script-src &#x27;none&#x27;');
    expect(html).toContain('style-src-attr &#x27;none&#x27;');
    expect(html).toContain('data-tw-motion=&quot;editorial&quot;');
    expect(html).toContain('data-tw-sandbox=&quot;true&quot;');
    expect(html).toContain('data-tw-replay=&quot;3&quot;');
    expect(html).toContain('data-tw-reveal=&quot;true&quot;');
    expect(html).not.toContain('style=&quot;opacity:0');
  });
});

describe('InvitationMotionProvider and MotionReveal', () => {
  it('keeps content completely still with no reveal attributes when motion preset is none', () => {
    const { container } = render(
      <InvitationMotionProvider preset="none">
        <MotionReveal>
          <p>Still section</p>
        </MotionReveal>
      </InvitationMotionProvider>,
    );
    expect(screen.getByText('Still section')).toBeDefined();
    expect(container.querySelector('[data-tw-reveal]')).toBeNull();
    const wrapper = screen.getByText('Still section').parentElement;
    expect(wrapper?.getAttribute('style')).toBeNull();
  });

  it('renders reveal hooks without inline styles in inert sandbox mode', () => {
    const html = renderToStaticMarkup(
      <InvitationMotionProvider preset="expressive" inert>
        <MotionReveal>
          <p>Sandbox section</p>
        </MotionReveal>
      </InvitationMotionProvider>,
    );
    expect(html).toContain('data-tw-reveal="true"');
    expect(html).not.toContain('style=');
  });

  it('reveals once at 15% visibility and keeps content visible after Activity hide and restore', async () => {
    let observerCallback: IntersectionObserverCallback | null = null;
    let observedThreshold: number | number[] | undefined;
    const OriginalIO = globalThis.IntersectionObserver;
    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin = '';
      readonly thresholds: ReadonlyArray<number>;
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        observerCallback = callback;
        observedThreshold = options?.threshold;
        this.thresholds = Array.isArray(options?.threshold)
          ? options.threshold
          : [options?.threshold ?? 0];
      }
      observe(target: Element) {
        if (observerCallback) {
          observerCallback(
            [
              {
                isIntersecting: true,
                intersectionRatio: 0.2,
                target,
              } as IntersectionObserverEntry,
            ],
            this,
          );
        }
      }
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
    globalThis.IntersectionObserver = MockIntersectionObserver;
    try {
      const view = (mode: 'visible' | 'hidden') => (
        <Activity mode={mode}>
          <InvitationMotionProvider preset="editorial">
            <MotionReveal>
              <p>Revealed story</p>
            </MotionReveal>
          </InvitationMotionProvider>
        </Activity>
      );
      const rendered = render(view('visible'));
      expect(observedThreshold).toBe(0.15);
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 40));
      });
      rendered.rerender(view('hidden'));
      rendered.rerender(view('visible'));
      const node = rendered.container.querySelector('[data-tw-reveal="true"]');
      expect(node).not.toBeNull();
      expect(node?.getAttribute('style') ?? '').not.toContain('opacity: 0;');
    } finally {
      globalThis.IntersectionObserver = OriginalIO;
    }
  });

  it('computes directional ViewTransition types only when motion is enabled', () => {
    expect(navTransitionTypes('home', 'events', 'subtle')).toEqual([
      'nav-forward',
    ]);
    expect(navTransitionTypes('gifts', 'events', 'editorial')).toEqual([
      'nav-back',
    ]);
    expect(navTransitionTypes('home', 'events', 'none')).toBeUndefined();
    expect(navTransitionTypes('home', 'home', 'expressive')).toBeUndefined();
  });

  it('enables LazyMotion in InvitationShell for standalone nonce previews and keeps inline sandbox inert', () => {
    const wedding = {
      ...demoWedding,
      opening_cover_enabled: false,
      theme: { ...defaultThemeConfig, motion: 'editorial' as const },
    };
    const guest = { name: '', query: '', invalid: false, rsvps: [] };

    const standaloneHtml = renderToStaticMarkup(
      <InvitationShell
        wedding={wedding}
        guest={guest}
        page="home"
        nonce="csp-nonce"
        stylesheet="/api/designs/ver-1/style.css">
        <MotionReveal>
          <p>Standalone preview section</p>
        </MotionReveal>
      </InvitationShell>,
    );
    expect(standaloneHtml).toContain('data-tw-reveal="true"');
    expect(standaloneHtml).toContain('opacity:0');
    expect(standaloneHtml).not.toContain('data-tw-ready="true"');
    expect(standaloneHtml).not.toMatch(
      /<div[^>]+data-tw-reveal="true"[^>]* style=/,
    );

    const sandboxHtml = renderToStaticMarkup(
      <InvitationShell
        wedding={wedding}
        guest={guest}
        page="home"
        nonce="csp-nonce"
        stylesheet="">
        <MotionReveal>
          <p>Inline sandbox section</p>
        </MotionReveal>
      </InvitationShell>,
    );
    expect(sandboxHtml).toContain('data-tw-reveal="true"');
    expect(sandboxHtml).not.toContain('opacity:0');
  });
});
