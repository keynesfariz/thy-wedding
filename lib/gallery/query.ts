import type { Page } from '@/lib/invitation/model';

export type GalleryKind = 'all' | 'studio' | 'community';
export type GalleryPrice = 'all' | 'free' | 'paid';
export type GallerySort = 'most_remixed' | 'newest';
export type GalleryPageSize = 6 | 9;

export type GalleryQuery = {
  kind: GalleryKind;
  price: GalleryPrice;
  sort: GallerySort;
  page: number;
  pageSize: GalleryPageSize;
};

export type RawSearchParams = Record<string, string | string[] | undefined>;

const VALID_KINDS = new Set<GalleryKind>(['all', 'studio', 'community']);
const VALID_PRICES = new Set<GalleryPrice>(['all', 'free', 'paid']);
const VALID_SORTS = new Set<GallerySort>(['most_remixed', 'newest']);
const VALID_PAGES = new Set<Page>(['home', 'events', 'rsvp', 'gifts', 'faq']);
const MAX_GALLERY_PAGE = 100;

export const DEFAULT_GALLERY_QUERY: GalleryQuery = {
  kind: 'all',
  price: 'all',
  sort: 'most_remixed',
  page: 1,
  pageSize: 9,
};

function firstParam(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

function parseEnum<T extends string>(
  raw: string,
  allowed: ReadonlySet<T>,
  fallback: T,
): T {
  return allowed.has(raw as T) ? (raw as T) : fallback;
}

function parsePage(raw: string): number {
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return 1;
  return Math.min(parsed, MAX_GALLERY_PAGE);
}

function parsePageSize(raw: string): GalleryPageSize {
  return raw === '6' ? 6 : 9;
}

export function normalizeGalleryQuery(raw: RawSearchParams): GalleryQuery {
  return {
    kind: parseEnum(firstParam(raw.kind), VALID_KINDS, 'all'),
    price: parseEnum(firstParam(raw.price), VALID_PRICES, 'all'),
    sort: parseEnum(firstParam(raw.sort), VALID_SORTS, 'most_remixed'),
    page: parsePage(firstParam(raw.page)),
    pageSize: parsePageSize(firstParam(raw.per)),
  };
}

export function buildGalleryHref(query: Partial<GalleryQuery>): string {
  const merged = { ...DEFAULT_GALLERY_QUERY, ...query };
  const params = new URLSearchParams();
  const entries: ReadonlyArray<[string, string, boolean]> = [
    ['kind', merged.kind, merged.kind !== 'all'],
    ['price', merged.price, merged.price !== 'all'],
    ['sort', merged.sort, merged.sort !== 'most_remixed'],
    [
      'page',
      String(Math.min(Math.trunc(merged.page), MAX_GALLERY_PAGE)),
      merged.page > 1,
    ],
    ['per', '6', merged.pageSize === 6],
  ];
  for (const [key, value, include] of entries) {
    if (include) params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `/gallery?${qs}` : '/gallery';
}

export function computePagination(
  totalCount: number,
  requestedPage: number,
  pageSize: GalleryPageSize,
) {
  const safeTotal = Math.max(0, Math.trunc(totalCount));
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage)), totalPages);
  const from = (page - 1) * pageSize;
  return {
    totalCount: safeTotal,
    totalPages,
    page,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    from,
    to: from + pageSize - 1,
  };
}

export function parseGalleryPreviewParams(raw: RawSearchParams): {
  page: Page;
  thumb: boolean;
} {
  const thumbRaw = firstParam(raw.thumb);
  return {
    page: parseEnum(firstParam(raw.page), VALID_PAGES, 'home'),
    thumb: thumbRaw === '1' || thumbRaw === 'true',
  };
}

export function galleryPreviewLink(
  designId: string,
  page: Page,
  thumb = false,
): string {
  const params = new URLSearchParams({ page });
  if (thumb) params.set('thumb', '1');
  return `/preview/gallery/${encodeURIComponent(designId)}?${params}`;
}
