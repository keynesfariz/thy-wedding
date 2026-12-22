'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import {
  buildGalleryHref,
  type GalleryKind,
  type GalleryPrice,
  type GalleryQuery,
  type GallerySort,
} from '@/lib/gallery/query';

const KIND_OPTIONS: ReadonlyArray<{ value: GalleryKind; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'studio', label: 'Studio Designs' },
  { value: 'community', label: 'Community Designs' },
];

export function GalleryFilters({ query }: { query: GalleryQuery }) {
  const router = useRouter();

  function navigate(patch: Partial<GalleryQuery>) {
    router.push(buildGalleryHref({ ...query, ...patch, page: 1 }));
  }

  return (
    <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
      <div
        role="group"
        aria-label="Design source"
        className="flex flex-wrap items-center gap-2">
        {KIND_OPTIONS.map((option) => (
          <Button
            key={option.value}
            size="sm"
            variant={query.kind === option.value ? 'default' : 'outline'}
            aria-pressed={query.kind === option.value}
            render={
              <Link
                href={buildGalleryHref({
                  ...query,
                  kind: option.value,
                  page: 1,
                })}
              />
            }>
            {option.label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <NativeSelect
          size="sm"
          aria-label="Filter by price"
          value={query.price}
          onChange={(event) =>
            navigate({ price: event.target.value as GalleryPrice })
          }>
          <NativeSelectOption value="all">All Prices</NativeSelectOption>
          <NativeSelectOption value="free">Free</NativeSelectOption>
          <NativeSelectOption value="paid">Paid Studio</NativeSelectOption>
        </NativeSelect>
        <NativeSelect
          size="sm"
          aria-label="Sort designs"
          value={query.sort}
          onChange={(event) =>
            navigate({ sort: event.target.value as GallerySort })
          }>
          <NativeSelectOption value="most_remixed">
            Most Remixed
          </NativeSelectOption>
          <NativeSelectOption value="newest">Newest</NativeSelectOption>
        </NativeSelect>
      </div>
    </div>
  );
}

export function GalleryPagination({
  query,
  page,
  totalPages,
  hasPrev,
  hasNext,
}: {
  query: GalleryQuery;
  page: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
}) {
  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Gallery pagination"
      className="flex items-center justify-between gap-4 border-t pt-6">
      {hasPrev ? (
        <Button
          size="sm"
          variant="outline"
          render={
            <Link href={buildGalleryHref({ ...query, page: page - 1 })} />
          }>
          <ChevronLeft data-icon="inline-start" />
          Previous
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled>
          <ChevronLeft data-icon="inline-start" />
          Previous
        </Button>
      )}
      <span className="text-muted-foreground text-xs tracking-wider uppercase">
        Page {page} of {totalPages}
      </span>
      {hasNext ? (
        <Button
          size="sm"
          variant="outline"
          render={
            <Link href={buildGalleryHref({ ...query, page: page + 1 })} />
          }>
          Next
          <ChevronRight data-icon="inline-end" />
        </Button>
      ) : (
        <Button size="sm" variant="outline" disabled>
          Next
          <ChevronRight data-icon="inline-end" />
        </Button>
      )}
    </nav>
  );
}
