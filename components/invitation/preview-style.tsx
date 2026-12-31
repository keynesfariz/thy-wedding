'use client';
import { useState } from 'react';
// A client navigation gets a new request nonce, but the original document CSP still applies.
export function PreviewStyle({
  nonce,
  standalone,
  css,
}: {
  nonce: string;
  standalone: boolean;
  css: string;
}) {
  const [documentNonce] = useState(() =>
    standalone && typeof document !== 'undefined'
      ? document.querySelector<HTMLScriptElement>('script[nonce]')?.nonce
      : undefined,
  );
  // Full Preview blocks inline style attributes. Only hide a reveal once
  // hydration has installed the viewport observer.
  const reveal = standalone
    ? '.tw-invitation-root [data-tw-reveal][data-tw-ready]{opacity:0}'
    : '';
  return <style nonce={documentNonce || nonce}>{css + reveal}</style>;
}
