'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import { pickCountdownTarget } from '@/lib/events/countdown';
import { copy } from './copy';

function subscribe(refresh: () => void) {
  const id = window.setInterval(refresh, 1000);
  window.addEventListener('focus', refresh);
  document.addEventListener('visibilitychange', refresh);
  return () => {
    window.clearInterval(id);
    window.removeEventListener('focus', refresh);
    document.removeEventListener('visibilitychange', refresh);
  };
}

function currentNow() {
  return Date.now();
}

function server() {
  return 0;
}

export function Countdown({
  locale,
  starts,
  children,
}: {
  locale: keyof typeof copy;
  starts: number[];
  children: ReactNode;
}) {
  const now = useSyncExternalStore(subscribe, currentNow, server);
  const target = pickCountdownTarget(starts, now);
  if (target === null) return null;
  const left = now > 0 ? Math.ceil((target - now) / 1000) : 0;
  const units = {
    days: Math.floor(left / 86400),
    hours: Math.floor(left / 3600) % 24,
    minutes: Math.floor(left / 60) % 60,
    seconds: left % 60,
  };
  return (
    <section id="tw-countdown" className="tw-section tw-countdown">
      <div className="tw-container">
        {children}
        <div className="tw-countdown-grid">
          {Object.entries(units).map(([key, value]) => (
            <div className="tw-countdown-unit" key={key}>
              <span className="tw-countdown-value">
                {now > 0 ? String(value).padStart(2, '0') : '–'}
              </span>
              <span className="tw-countdown-label">
                {copy[locale][key as keyof typeof units]}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
