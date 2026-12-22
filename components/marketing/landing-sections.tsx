import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Gift,
  HelpCircle,
  Home,
  Palette,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react';
import { GalleryCard } from '@/components/gallery/gallery-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import type { GalleryCardItem } from '@/lib/gallery/data';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Pick Modular Features',
    description:
      'Start with the Base Wedding Invitation and toggle only the paid Features you need — no bloated bundles or recurring subscriptions.',
    icon: SlidersHorizontal,
  },
  {
    step: '02',
    title: 'Style in AI Design Canvas',
    description:
      'Prompt custom typography, palettes, and layouts in our sanitized AI Design Canvas, or remix any Studio or Open Community Design at 0 credits.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Share & Track Smart RSVP',
    description:
      'Send personalized WhatsApp guest links, track per-occasion attendance and meal choices, and moderate heartfelt Wedding Wishes.',
    icon: Users,
  },
] as const;

const GUEST_PAGES = [
  {
    name: 'Home',
    summary:
      'Opening cover, hero portrait, couple intro, countdown, and story.',
    icon: Home,
  },
  {
    name: 'Events',
    summary: 'Ceremony & reception schedule, dress code, and interactive map.',
    icon: CalendarDays,
  },
  {
    name: 'RSVP',
    summary: 'Personalized guest greeting, pax limits, and per-occasion reply.',
    icon: CheckCircle2,
  },
  {
    name: 'Gifts',
    summary:
      'Cash fund bank transfer details, QRIS, and curated gift registry.',
    icon: Gift,
  },
  {
    name: 'FAQ',
    summary:
      'Clear travel, parking, attire, and guestbook answers in one place.',
    icon: HelpCircle,
  },
] as const;

export function HeroVisualPeek() {
  return (
    <Card className="overflow-hidden pt-0">
      <div className="bg-muted border-border relative aspect-16/10 w-full overflow-hidden border-b">
        <Image
          src="/demo-garden.svg"
          alt="Anonymized Jane and John Doe editorial wedding invitation preview"
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 480px"
          className="object-cover"
        />
        <div className="bg-background/90 border-border absolute inset-x-3 bottom-3 flex min-w-0 flex-col gap-1 border p-3 backdrop-blur-xs sm:inset-x-4 sm:bottom-4 sm:p-4">
          <span className="text-muted-foreground text-xs font-medium tracking-widest uppercase">
            AI Design Canvas · Live Preview
          </span>
          <p className="font-heading text-lg font-semibold">
            Jane &amp; John Doe
          </p>
          <p className="text-muted-foreground text-xs">
            Saturday, 18 October 2026 · Rose Garden, Jakarta
          </p>
        </div>
      </div>
      <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-4 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {GUEST_PAGES.map((page) => (
            <Badge key={page.name} variant="outline">
              {page.name}
            </Badge>
          ))}
        </div>
        <span className="text-muted-foreground">5-page isolated renderer</span>
      </CardContent>
    </Card>
  );
}

export function VisualShowcaseSection() {
  return (
    <section
      id="how-it-works"
      className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-16">
      <header className="flex max-w-2xl flex-col gap-2">
        <p className="text-primary text-xs font-semibold tracking-widest uppercase">
          How It Works
        </p>
        <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
          From AI Design Canvas to a 5-Page Guest Experience
        </h2>
        <p className="text-muted-foreground text-sm/relaxed sm:text-base">
          Every ThyWedding invitation is authored in a calm workspace and
          published into a fast, zero-bloat multi-page site tailored for mobile
          guests.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {WORKFLOW_STEPS.map(({ step, title, description, icon: Icon }) => (
          <Card key={step}>
            <CardHeader className="gap-3">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="outline">{step}</Badge>
                <Icon
                  className="text-primary size-4 shrink-0"
                  aria-hidden="true"
                />
              </div>
              <CardTitle className="text-base">{title}</CardTitle>
              <CardDescription className="text-sm/relaxed">
                {description}
              </CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">
              Five Dedicated Guest Pages, One Cohesive Aesthetic
            </CardTitle>
            <Badge variant="secondary">Desktop &amp; Mobile Ready</Badge>
          </div>
          <CardDescription>
            Guests glide through focused pages instead of an endless cluttered
            scroll, with instant personalized greetings via WhatsApp links.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {GUEST_PAGES.map(({ name, summary, icon: Icon }) => (
              <div
                key={name}
                className="border-border bg-muted/30 flex flex-col gap-2 border p-3.5">
                <div className="flex items-center gap-2">
                  <Icon
                    className="text-primary size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold">{name}</span>
                </div>
                <p className="text-muted-foreground text-xs/relaxed">
                  {summary}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  );
}

export function FeaturedGalleryGrid({ items }: { items: GalleryCardItem[] }) {
  if (items.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Palette />
          </EmptyMedia>
          <EmptyTitle>Shared Gallery previews are warming up</EmptyTitle>
          <EmptyDescription>
            Explore Studio Designs and Open Community Designs in the full Shared
            Gallery.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" render={<Link href="/gallery" />}>
            Open Shared Gallery
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <GalleryCard key={item.designId} item={item} />
      ))}
    </div>
  );
}

export function FinalCtaBand({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const ctaHref = isAuthenticated ? '/onboarding' : '/login';
  const ctaLabel = isAuthenticated
    ? 'Start a New Wedding'
    : 'Start your Wedding';

  return (
    <Card className="bg-muted/40">
      <CardContent className="flex flex-col items-start justify-between gap-6 py-8 sm:flex-row sm:items-center">
        <div className="flex max-w-xl flex-col gap-2">
          <h3 className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">
            Ready to craft an invitation guests will remember?
          </h3>
          <p className="text-muted-foreground text-sm/relaxed">
            Draft your wedding for free with 5 starter AI Credits. Pay one
            transparent integer-IDR total only when you publish.
          </p>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-3">
          <Button
            size="lg"
            className="h-auto min-h-10 max-w-full py-2 text-center whitespace-normal"
            render={<Link href={ctaHref} />}>
            {ctaLabel}
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="h-auto min-h-10 max-w-full py-2 text-center whitespace-normal"
            render={<Link href="/gallery" />}>
            Browse Shared Gallery
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
