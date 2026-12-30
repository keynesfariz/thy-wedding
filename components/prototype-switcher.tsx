'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PrototypeVariant {
  key: string;
  name: string;
}

export function PrototypeSwitcher({
  variants,
  current,
}: {
  variants: readonly PrototypeVariant[];
  current: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const currentIndex = Math.max(
    0,
    variants.findIndex((v) => v.key === current),
  );
  const active = variants[currentIndex] ?? variants[0];

  function selectIndex(nextIndex: number) {
    const wrapped = (nextIndex + variants.length) % variants.length;
    const nextKey = variants[wrapped].key;
    const params = new URLSearchParams(searchParams.toString());
    params.set('variant', nextKey);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        selectIndex(currentIndex - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        selectIndex(currentIndex + 1);
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (process.env.NODE_ENV === 'production') {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Prototype variant switcher"
      className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-700 bg-zinc-950/95 px-2 py-1.5 text-zinc-50 shadow-xl backdrop-blur">
      <button
        type="button"
        onClick={() => selectIndex(currentIndex - 1)}
        aria-label="Previous variant"
        className="flex size-7 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white">
        <ChevronLeft className="size-4" />
      </button>
      <div className="flex items-center gap-2 px-2.5 text-xs font-medium whitespace-nowrap select-none">
        <span className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[11px] text-amber-300">
          PROTOTYPE
        </span>
        <span>
          {active.key} ({active.name})
        </span>
        <span className="text-zinc-400">
          {currentIndex + 1}/{variants.length}
        </span>
      </div>
      <button
        type="button"
        onClick={() => selectIndex(currentIndex + 1)}
        aria-label="Next variant"
        className="flex size-7 items-center justify-center rounded-full text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white">
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}
