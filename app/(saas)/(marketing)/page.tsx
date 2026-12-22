import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { FaqSection } from '@/components/marketing/faq-section';
import {
  FeaturedGalleryGrid,
  FinalCtaBand,
  HeroVisualPeek,
  VisualShowcaseSection,
} from '@/components/marketing/landing-sections';
import { PricingCalculator } from '@/components/marketing/pricing-calculator';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  getFeaturedGalleryDesigns,
  getMarketingPricingCatalog,
} from '@/lib/marketing/data';
import { AccountLink, isSignedIn } from './account-link';

export const metadata: Metadata = {
  title: 'ThyWedding — Editorial Digital Wedding Invitations',
  description:
    'Design, customize, and publish editorial 5-page wedding invitations with AI Design Canvas, transparent modular integer-IDR pricing, Smart RSVP, and Shared Gallery inspiration.',
};

async function AuthenticatedPricingCalculator() {
  const [catalog, signedIn] = await Promise.all([
    getMarketingPricingCatalog(),
    isSignedIn(),
  ]);
  return <PricingCalculator catalog={catalog} isAuthenticated={signedIn} />;
}

async function StaticPricingCalculatorFallback() {
  const catalog = await getMarketingPricingCatalog();
  return <PricingCalculator catalog={catalog} isAuthenticated={false} />;
}

async function FeaturedGalleryContent() {
  const items = await getFeaturedGalleryDesigns();
  return <FeaturedGalleryGrid items={items} />;
}

function FeaturedGallerySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="aspect-4/3 w-full" />
      ))}
    </div>
  );
}

async function AuthAwareFinalCta() {
  const signedIn = await isSignedIn();
  return <FinalCtaBand isAuthenticated={signedIn} />;
}

export default function MarketingHomePage() {
  return (
    <div className="flex flex-col">
      <section className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 px-6 py-14 lg:grid-cols-12 lg:py-20">
        <div className="flex flex-col items-start gap-5 lg:col-span-7">
          <Badge variant="outline">
            Draft for free · One-time integer-IDR pricing
          </Badge>
          <h1 className="font-heading text-4xl font-semibold tracking-tight sm:text-5xl">
            Editorial digital wedding invitations, crafted in minutes.
          </h1>
          <p className="text-muted-foreground max-w-xl text-base/relaxed">
            Style a bespoke 5-page wedding invitation in the AI Design Canvas or
            remix curated Shared Gallery Designs. Add modular Features like
            Smart RSVP and pay once when you publish.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <AccountLink primary signedOutAction="Start Designing Free" />
            <Button
              variant="outline"
              size="lg"
              render={<Link href="/gallery" />}>
              Browse Shared Gallery
            </Button>
          </div>
        </div>
        <div className="lg:col-span-5">
          <HeroVisualPeek />
        </div>
      </section>

      <Separator />

      <VisualShowcaseSection />

      <Separator />

      <section
        id="pricing"
        className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
        <header className="flex max-w-2xl flex-col gap-2">
          <p className="text-primary text-xs font-semibold tracking-widest uppercase">
            Modular Pricing
          </p>
          <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            Pay Only for the Features You Use
          </h2>
          <p className="text-muted-foreground text-sm/relaxed sm:text-base">
            Every price is a single one-time integer-IDR fee. Pick your Features
            below and carry them straight into onboarding.
          </p>
        </header>
        <Suspense fallback={<StaticPricingCalculatorFallback />}>
          <AuthenticatedPricingCalculator />
        </Suspense>
      </section>

      <Separator />

      <section
        id="featured-gallery"
        className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex max-w-2xl flex-col gap-2">
            <p className="text-primary text-xs font-semibold tracking-widest uppercase">
              Shared Gallery
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Featured Designs Ready to Preview &amp; Remix
            </h2>
            <p className="text-muted-foreground text-sm/relaxed sm:text-base">
              Inspect anonymized Jane &amp; John Doe previews across Studio
              Designs and Open Community Designs before making them your own.
            </p>
          </div>
          <Button variant="outline" render={<Link href="/gallery" />}>
            Explore all designs
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Button>
        </header>
        <Suspense fallback={<FeaturedGallerySkeleton />}>
          <FeaturedGalleryContent />
        </Suspense>
      </section>

      <Separator />

      <section
        id="faq"
        className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <header className="flex flex-col gap-2 lg:col-span-5">
            <p className="text-primary text-xs font-semibold tracking-widest uppercase">
              FAQ
            </p>
            <h2 className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
              Common Questions
            </h2>
            <p className="text-muted-foreground text-sm/relaxed">
              Everything you need to know about free drafting, modular IDR
              pricing, AI Credits, and privacy.
            </p>
          </header>
          <div className="lg:col-span-7">
            <FaqSection />
          </div>
        </div>
        <Suspense fallback={<FinalCtaBand isAuthenticated={false} />}>
          <AuthAwareFinalCta />
        </Suspense>
      </section>
    </div>
  );
}
