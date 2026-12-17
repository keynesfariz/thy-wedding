"use client";

// PROTOTYPE: Extended 5-page semantic React DOM + 4 locked Studio Designs
// switchable via `?variant=A|B|C|D` and `?page=home|events|rsvp|gifts|faq` on `/prototype/wedding-sections`.

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  BookOpen,
  Monitor,
  Palette,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import { WeddingSections } from "./WeddingSections";
import { THEME_VARIANTS } from "./themes";
import type { LogoMode, WeddingPageKey } from "./wedding-data";

const PAGES: { key: WeddingPageKey; label: string; slugSuffix: string }[] = [
  { key: "home", label: "Home", slugSuffix: "" },
  { key: "events", label: "Events", slugSuffix: "/events" },
  { key: "rsvp", label: "RSVP", slugSuffix: "/rsvp" },
  { key: "gifts", label: "Gifts", slugSuffix: "/gifts" },
  { key: "faq", label: "FAQ", slugSuffix: "/faq" },
];

const LOGO_MODES: { key: LogoMode; label: string }[] = [
  { key: "monochrome", label: "Mono Mask" },
  { key: "original", label: "Color SVG" },
  { key: "none", label: "Monogram" },
];

const COVER_STORAGE_KEY = "tw-proto-cover-dismissed:moudy-trevin";

function WeddingSectionsPrototypeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const variantKey = searchParams.get("variant") ?? "A";
  const activeTheme =
    THEME_VARIANTS.find((t) => t.key === variantKey) ?? THEME_VARIANTS[0];

  const pageParam = searchParams.get("page") as WeddingPageKey | null;
  const activePage: WeddingPageKey = PAGES.some((p) => p.key === pageParam)
    ? (pageParam as WeddingPageKey)
    : "home";

  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [logoMode, setLogoMode] = useState<LogoMode>("monochrome");
  const [hasValidToken, setHasValidToken] = useState(true);
  const [coverOpen, setCoverOpen] = useState(false);

  useEffect(() => {
    try {
      const dismissed = sessionStorage.getItem(COVER_STORAGE_KEY) === "1";
      setCoverOpen(!dismissed && activePage === "home");
    } catch {
      setCoverOpen(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismissCover = () => {
    setCoverOpen(false);
    try {
      sessionStorage.setItem(COVER_STORAGE_KEY, "1");
    } catch {
      // Ignore storage errors in private frames
    }
  };

  const handleReopenCover = () => {
    try {
      sessionStorage.removeItem(COVER_STORAGE_KEY);
    } catch {
      // Ignore
    }
    navigatePage("home");
    setCoverOpen(true);
  };

  const navigatePage = (nextPage: WeddingPageKey) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("page", nextPage);
    if (!params.get("variant")) params.set("variant", activeTheme.key);
    router.replace(`?${params.toString()}`, { scroll: true });
    if (nextPage !== "home") {
      setCoverOpen(false);
    }
  };

  const activePageMeta = PAGES.find((p) => p.key === activePage) ?? PAGES[0];
  const simulatedGuestUrl = `/the-wedding-of/moudy-trevin${activePageMeta.slugSuffix}${
    hasValidToken ? "?invite=aB3k9Lm2Qp7Z" : ""
  }`;

  return (
    <div
      className={`min-h-screen ${
        viewport === "mobile" ? "bg-neutral-200 pb-24" : "bg-transparent"
      }`}
    >
      {/* Preload all 4 Google Font pairings for instant zero-flash variant switching */}
      {THEME_VARIANTS.map((theme) => (
        <link key={theme.key} rel="stylesheet" href={theme.fontUrl} />
      ))}

      {/* Prototype Canvas Toolbar */}
      <div className="sticky top-0 z-40 border-b border-neutral-300 bg-neutral-100/95 px-3 py-2 text-xs text-neutral-700 backdrop-blur sm:px-4">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          {/* Page Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden font-semibold text-neutral-900 lg:inline">
              PROTOTYPE
            </span>
            <div
              role="group"
              aria-label="Preview Page Switcher"
              className="flex items-center gap-0.5 rounded-md border border-neutral-300 bg-white p-0.5"
            >
              {PAGES.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => navigatePage(p.key)}
                  className={`rounded px-2.5 py-1 font-medium transition-colors ${
                    activePage === p.key
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600 hover:bg-neutral-100"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <code className="hidden rounded border border-neutral-300 bg-white px-2 py-1 font-mono text-[11px] text-neutral-600 2xl:inline">
              {simulatedGuestUrl}
            </code>
          </div>

          {/* Right Controls: Token State, Logo Mode, Cover, Viewport */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Token Toggle available on ALL pages so user can test 3 vs 2 events, RSVP gate & Sangjit FAQ */}
            <button
              type="button"
              onClick={() => setHasValidToken((v) => !v)}
              className={`flex items-center gap-1 rounded-md border px-2 py-1.5 font-medium ${
                hasValidToken
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              }`}
              title="Toggle personal RSVP invite token (shows/hides invite-only Sangjit event & RSVP form)"
            >
              {hasValidToken ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>Invite Token</span>
                </>
              ) : (
                <>
                  <ShieldOff className="h-3.5 w-3.5" />
                  <span>Public Only</span>
                </>
              )}
            </button>

            {/* Logo Mode Toggle */}
            <div
              role="group"
              aria-label="Wedding Logo Mode"
              className="flex items-center gap-0.5 rounded-md border border-neutral-300 bg-white p-0.5"
            >
              <Palette className="mx-1.5 h-3.5 w-3.5 text-neutral-500" />
              {LOGO_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setLogoMode(m.key)}
                  className={`rounded px-2 py-1 whitespace-nowrap ${
                    logoMode === m.key
                      ? "bg-neutral-900 text-white"
                      : "text-neutral-600 hover:bg-neutral-100"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {/* Re-open Cover button */}
            <button
              type="button"
              onClick={handleReopenCover}
              className="flex items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 py-1.5 text-neutral-700 hover:bg-neutral-50"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cover</span>
            </button>

            {/* Desktop / Mobile Viewport Toggle */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-md border border-neutral-300 bg-white p-0.5">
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
        </div>
      </div>

      {/* Active Theme Scoped CSS Override */}
      <style dangerouslySetInnerHTML={{ __html: activeTheme.css }} />

      {/* Preview Container */}
      <div
        className={`relative mx-auto transition-all duration-200 ${
          viewport === "mobile"
            ? "my-6 w-[390px] overflow-x-clip rounded-[32px] border-8 border-neutral-900 shadow-2xl"
            : "w-full"
        }`}
      >
        <WeddingSections
          activePage={activePage}
          onNavigatePage={navigatePage}
          logoMode={logoMode}
          hasValidToken={hasValidToken}
          coverOpen={coverOpen}
          onDismissCover={handleDismissCover}
        />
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
    <Suspense
      fallback={<div className="p-8 text-sm">Loading prototype...</div>}
    >
      <WeddingSectionsPrototypeContent />
    </Suspense>
  );
}
