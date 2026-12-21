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
  return <style nonce={documentNonce || nonce}>{css}</style>;
}
