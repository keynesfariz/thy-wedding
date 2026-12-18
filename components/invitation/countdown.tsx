'use client';
import { useSyncExternalStore, type ReactNode } from 'react';
import { copy } from './copy';
function tick(refresh: () => void) {
  const id = setInterval(refresh, 1000);
  return () => clearInterval(id);
}
function currentSecond() {
  return Math.floor(Date.now() / 1000);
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
  const now = useSyncExternalStore(tick, currentSecond, server);
  const target = starts.find((start) => start > now);
  if (!target) return null;
  const left = target - now;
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
                {now ? String(value).padStart(2, '0') : '–'}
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
