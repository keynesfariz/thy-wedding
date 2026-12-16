"use client";

// PROTOTYPE: Three radically different pure-CSS override themes on the exact same
// unstyled semantic React wedding sections, switchable via `?variant=` on `/prototype/wedding-sections`.

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Monitor, Smartphone } from "lucide-react";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { WeddingSections } from "./WeddingSections";
import { THEME_VARIANTS } from "./themes";

function WeddingSectionsPrototypeContent() {
  const searchParams = useSearchParams();
  const variantKey = searchParams.get("variant") ?? "A";
  const activeTheme =
    THEME_VARIANTS.find((t) => t.key === variantKey) ?? THEME_VARIANTS[0];

  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");

  return (
    <div
      className={`min-h-screen ${
        viewport === "mobile" ? "bg-neutral-200 pb-24" : "bg-transparent"
      }`}
    >
      {/* Preload all 3 Google Font pairings for instant zero-flash variant switching */}
      {THEME_VARIANTS.map((theme) => (
        <link key={theme.key} rel="stylesheet" href={theme.fontUrl} />
      ))}

      {/* Prototype Viewport Toggle */}
      <div className="sticky top-0 z-40 flex items-center justify-between gap-2 border-b border-neutral-300 bg-neutral-100/95 px-3 py-2 text-xs text-neutral-700 backdrop-blur sm:px-4">
        <span className="truncate">
          <strong>PROTOTYPE:</strong>{" "}
          <span className="hidden sm:inline">
            Fixed semantic DOM + pure CSS override (
          </span>
          {activeTheme.label}
          <span className="hidden sm:inline">)</span>
        </span>
        <div className="flex shrink-0 items-center gap-1 rounded-md border border-neutral-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`flex items-center gap-1 rounded px-2 py-1 whitespace-nowrap ${
              viewport === "desktop"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`flex items-center gap-1 rounded px-2 py-1 whitespace-nowrap ${
              viewport === "mobile"
                ? "bg-neutral-900 text-white"
                : "text-neutral-600 hover:bg-neutral-100"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Mobile</span>
          </button>
        </div>
      </div>

      {/* Active Theme Scoped CSS Override */}
      <style dangerouslySetInnerHTML={{ __html: activeTheme.css }} />

      {/* Preview Container */}
      <div
        className={`mx-auto transition-all duration-200 ${
          viewport === "mobile"
            ? "my-6 w-[390px] overflow-hidden rounded-[32px] border-8 border-neutral-900 shadow-2xl"
            : "w-full"
        }`}
      >
        <WeddingSections />
      </div>

      <PrototypeSwitcher
        variants={THEME_VARIANTS.map((t) => ({ key: t.key, label: t.label }))}
        current={activeTheme.key}
      />
    </div>
  );
}

export default function WeddingSectionsPrototypePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading prototype...</div>}>
      <WeddingSectionsPrototypeContent />
    </Suspense>
  );
}
