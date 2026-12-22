import { Suspense } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Palette } from 'lucide-react';
import { GalleryCard } from '@/components/gallery/gallery-card';
import {
  GalleryFilters,
  GalleryPagination,
} from '@/components/gallery/gallery-filters';
import { Button } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { getSharedGalleryPage } from '@/lib/gallery/data';
import {
  normalizeGalleryQuery,
  type RawSearchParams,
} from '@/lib/gallery/query';

export const metadata: Metadata = {
  title: 'Shared Gallery | ThyWedding',
  description:
    'Browse anonymized Studio Designs and Community Designs ready to preview and remix for your wedding invitation.',
};

function GallerySkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-12 w-full" />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="aspect-4/3 w-full" />
        ))}
      </div>
    </div>
  );
}

async function GalleryResults({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const query = normalizeGalleryQuery(await searchParams);
  const result = await getSharedGalleryPage(query);

  return (
    <div className="flex flex-col gap-6">
      <GalleryFilters query={query} />
      {result.items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Palette />
            </EmptyMedia>
            <EmptyTitle>No designs match these filters</EmptyTitle>
            <EmptyDescription>
              Try switching the source or price filter to explore more Studio
              and Community Designs.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" render={<Link href="/gallery" />}>
              Reset filters
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {result.items.map((item) => (
            <GalleryCard key={item.designId} item={item} />
          ))}
        </div>
      )}
      <GalleryPagination
        query={query}
        page={result.page}
        totalPages={result.totalPages}
        hasPrev={result.hasPrev}
        hasNext={result.hasNext}
      />
    </div>
  );
}

export default function SharedGalleryPage({
  searchParams,
}: PageProps<'/gallery'>) {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-2">
        <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
          Shared Gallery
        </p>
        <h1 className="font-heading text-3xl font-semibold tracking-wide">
          Explore Wedding Designs
        </h1>
        <p className="text-muted-foreground max-w-2xl text-sm/relaxed">
          Every preview uses anonymized Jane &amp; John Doe demo content. Pick a
          Studio Design or an Open Community Design to customize in your own AI
          Design Canvas.
        </p>
      </header>
      <Suspense fallback={<GallerySkeleton />}>
        <GalleryResults searchParams={searchParams} />
      </Suspense>
    </section>
  );
}
