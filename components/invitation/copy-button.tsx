'use client';
import { useHydrated } from './overlays';
import { Button } from '@ui-sdk/react/button';
import { useState, useEffect } from 'react';
export function CopyButton({
  value,
  kind,
  locale,
}: {
  value: string;
  kind: 'address' | 'number';
  locale: 'en' | 'id';
}) {
  const hydrated = useHydrated();
  const labels =
    locale === 'id'
      ? [
          kind === 'address' ? 'Salin alamat' : 'Salin nomor',
          'Tersalin',
          'Silakan salin secara manual',
        ]
      : [
          kind === 'address' ? 'Copy address' : 'Copy number',
          'Copied',
          'Please copy manually',
        ];
  const [result, setResult] = useState(0);
  useEffect(() => {
    if (!result) return;
    const timeout = setTimeout(() => setResult(0), 3000);
    return () => clearTimeout(timeout);
  }, [result]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setResult(1);
    } catch {
      setResult(2);
    }
  }
  return (
    <Button
      disabled={!hydrated}
      type="button"
      className="tw-copy-inline-btn"
      onClick={copy}
      aria-live="polite">
      {labels[result]}
    </Button>
  );
}
