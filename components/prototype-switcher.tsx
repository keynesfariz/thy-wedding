"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface PrototypeVariant {
  key: string;
  label: string;
}

interface PrototypeSwitcherProps {
  variants: PrototypeVariant[];
  current: string;
}

export function PrototypeSwitcher({ variants, current }: PrototypeSwitcherProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const currentIndex = Math.max(
    0,
    variants.findIndex((v) => v.key === current)
  );
  const active = variants[currentIndex] ?? variants[0];

  const goTo = (index: number) => {
    const next = variants[(index + variants.length) % variants.length];
    const params = new URLSearchParams(searchParams.toString());
    params.set("variant", next.key);
    router.replace(`?${params.toString()}`, { scroll: false });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable ||
          target.closest('[role="tablist"]'))
      ) {
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(currentIndex - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(currentIndex + 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <div
      role="region"
      aria-label="Prototype variant switcher"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-neutral-700 bg-neutral-950/95 px-4 py-2 text-xs font-medium text-neutral-100 shadow-2xl backdrop-blur"
    >
      <button
        type="button"
        onClick={() => goTo(currentIndex - 1)}
        aria-label="Previous variant"
        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-neutral-800"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[190px] text-center tracking-wide">
        <strong className="text-amber-400">{active.key}</strong> ({active.label})
      </span>
      <button
        type="button"
        onClick={() => goTo(currentIndex + 1)}
        aria-label="Next variant"
        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-neutral-800"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
