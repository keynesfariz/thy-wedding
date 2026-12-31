'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';
import { presetDurations, type ThemeConfig } from '@/lib/designs/theme-config';
import type { Page } from '@/lib/invitation/model';

type MotionPreset = ThemeConfig['motion'];

type MotionContextValue = {
  preset: MotionPreset;
  duration?: number;
  inert: boolean;
  standalone?: boolean;
};

const MotionContext = createContext<MotionContextValue>({
  preset: 'none',
  inert: false,
});

const PRESET_CURVES: Record<
  Exclude<MotionPreset, 'none'>,
  {
    y: number;
    stagger: number;
    ease: [number, number, number, number];
  }
> = {
  subtle: {
    y: 12,
    stagger: 0.05,
    ease: [0.22, 1, 0.36, 1],
  },
  editorial: {
    y: 20,
    stagger: 0.08,
    ease: [0.16, 1, 0.3, 1],
  },
  dramatic: { y: 50, stagger: 0.13, ease: [0.2, 1, 0.24, 1] },
  expressive: {
    y: 30,
    stagger: 0.1,
    ease: [0.12, 0.9, 0.2, 1],
  },
};

const PAGE_ORDER: readonly Page[] = ['home', 'events', 'rsvp', 'gifts', 'faq'];

export function navTransitionTypes(
  from: Page | undefined,
  to: Page,
  motion: MotionPreset,
): string[] | undefined {
  if (motion === 'none' || !from || from === to) return undefined;
  return PAGE_ORDER.indexOf(to) > PAGE_ORDER.indexOf(from)
    ? ['nav-forward']
    : ['nav-back'];
}

export function useMotionPreset(): MotionPreset {
  return useContext(MotionContext).preset;
}

export function InvitationMotionProvider({
  preset,
  duration,
  inert = false,
  standalone = false,
  children,
}: {
  preset: MotionPreset;
  duration?: number;
  inert?: boolean;
  standalone?: boolean;
  children: ReactNode;
}) {
  const value = { preset, duration, inert, standalone };
  if (inert || preset === 'none') {
    return (
      <MotionContext.Provider value={value}>{children}</MotionContext.Provider>
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        <MotionContext.Provider value={value}>
          {children}
        </MotionContext.Provider>
      </LazyMotion>
    </MotionConfig>
  );
}

function markRevealReady(node: HTMLDivElement | null) {
  if (node) node.dataset.twReady = 'true';
}

export function MotionReveal({
  children,
  className,
  delayIndex = 0,
}: {
  children: ReactNode;
  className?: string;
  delayIndex?: number;
}) {
  const { preset, duration, inert, standalone } = useContext(MotionContext);
  if (preset === 'none') {
    return <div className={className}>{children}</div>;
  }
  if (inert) {
    return (
      <div className={className} data-tw-reveal="true">
        {children}
      </div>
    );
  }
  const curve = PRESET_CURVES[preset];
  return (
    <m.div
      className={className}
      data-tw-reveal="true"
      ref={standalone ? markRevealReady : undefined}
      initial={standalone ? undefined : { opacity: 0, y: curve.y }}
      whileInView={
        standalone ? { opacity: [0, 1], y: [curve.y, 0] } : { opacity: 1, y: 0 }
      }
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: (duration ?? presetDurations[preset]) / 1000,
        delay: Math.min(delayIndex, 4) * curve.stagger,
        ease: curve.ease,
      }}>
      {children}
    </m.div>
  );
}
