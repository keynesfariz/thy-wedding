import { cacheLife, cacheTag } from 'next/cache';
import { z } from 'zod';
import { cacheTags } from '@/lib/cache/tags';
import {
  resolveThemeConfig,
  type ThemeConfig,
} from '@/lib/designs/theme-config';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import type { Tables } from '@/lib/supabase/database.types';
import {
  DEFAULT_GALLERY_QUERY,
  computePagination,
  type GalleryKind,
  type GalleryPageSize,
  type GalleryPrice,
  type GalleryQuery,
  type GallerySort,
} from './query';

export type GalleryCardItem = {
  designId: string;
  designVersionId: string;
  kind: 'studio' | 'community';
  name: string;
  tier: 'open' | 'exclusive';
  studioPriceIdr: number;
  remixCount: number;
  creatorDisplayName: string | null;
  creatorAvatarUrl: string | null;
  publishedAt: string | null;
  canRemix: boolean;
};

type SharedGalleryPageResult = {
  items: GalleryCardItem[];
  totalCount: number;
  page: number;
  pageSize: GalleryPageSize;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
};

export type GalleryDesignDetail = GalleryCardItem & {
  googleFonts: string[];
  themeConfig: ThemeConfig;
  sanitizerVersion: string;
};

type PublicGalleryRow = Tables<'public_gallery_designs'>;

const GALLERY_COLUMNS =
  'design_id,design_version_id,kind,name,tier,studio_price_idr,remix_count,creator_display_name,creator_avatar_url,published_at';

const DESIGN_DETAIL_COLUMNS =
  'id,wedding_id,creator_id,kind,name,tier,studio_published,studio_published_version_id,studio_price_idr,current_version_id,remix_count,updated_at';

const uuidSchema = z.uuid();

function mapGalleryCardRow(row: PublicGalleryRow): GalleryCardItem | null {
  if (!row.design_id || !row.design_version_id || !row.name) return null;
  const kind = row.kind === 'studio' ? 'studio' : 'community';
  const tier = row.tier === 'exclusive' ? 'exclusive' : 'open';
  return {
    designId: row.design_id,
    designVersionId: row.design_version_id,
    kind,
    name: row.name,
    tier,
    studioPriceIdr: Number(row.studio_price_idr ?? 0),
    remixCount: Number(row.remix_count ?? 0),
    creatorDisplayName: row.creator_display_name,
    creatorAvatarUrl: row.creator_avatar_url,
    publishedAt: row.published_at,
    canRemix: kind === 'studio' || tier === 'open',
  };
}

function parseGoogleFonts(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

async function loadSharedGalleryPage(
  kind: GalleryKind,
  price: GalleryPrice,
  sort: GallerySort,
  page: number,
  pageSize: GalleryPageSize,
  remixableOnly: boolean,
): Promise<SharedGalleryPageResult> {
  'use cache: remote';
  cacheTag(cacheTags.gallery());
  cacheLife('hours');

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  let query = createSupabaseAdminClient()
    .from('public_gallery_designs')
    .select(GALLERY_COLUMNS, { count: 'exact' });

  if (remixableOnly) query = query.neq('tier', 'exclusive');
  if (kind !== 'all') query = query.eq('kind', kind);
  if (price === 'free') query = query.eq('studio_price_idr', 0);
  if (price === 'paid') {
    query = query.eq('kind', 'studio').gt('studio_price_idr', 0);
  }
  if (sort === 'most_remixed') {
    query = query.order('remix_count', { ascending: false });
  }
  query = query
    .order('published_at', { ascending: false, nullsFirst: false })
    .order('design_id', { ascending: true })
    .range(from, to);

  const { data, count } = await query.throwOnError();
  const items = (data ?? [])
    .map(mapGalleryCardRow)
    .filter((item): item is GalleryCardItem => item !== null);
  const pagination = computePagination(count ?? items.length, page, pageSize);

  return {
    items,
    totalCount: pagination.totalCount,
    page: pagination.page,
    pageSize,
    totalPages: pagination.totalPages,
    hasPrev: pagination.hasPrev,
    hasNext: pagination.hasNext,
  };
}

export async function getSharedGalleryPage(
  query: Partial<GalleryQuery> & { remixableOnly?: boolean } = {},
): Promise<SharedGalleryPageResult> {
  const normalized: GalleryQuery = {
    ...DEFAULT_GALLERY_QUERY,
    ...query,
  };
  return loadSharedGalleryPage(
    normalized.kind,
    normalized.price,
    normalized.sort,
    normalized.page,
    normalized.pageSize,
    Boolean(query.remixableOnly),
  );
}

type DesignRow = Pick<
  Tables<'designs'>,
  | 'id'
  | 'wedding_id'
  | 'creator_id'
  | 'kind'
  | 'name'
  | 'tier'
  | 'studio_published'
  | 'studio_published_version_id'
  | 'studio_price_idr'
  | 'current_version_id'
  | 'remix_count'
  | 'updated_at'
>;

async function resolvePublishedVersion(
  db: ReturnType<typeof createSupabaseAdminClient>,
  design: DesignRow,
): Promise<{ versionId: string; publishedAt: string | null } | null> {
  if (design.kind === 'studio') {
    if (!design.studio_published || !design.studio_published_version_id)
      return null;
    return {
      versionId: design.studio_published_version_id,
      publishedAt: design.updated_at,
    };
  }
  if (!design.wedding_id) return null;
  const { data: wedding } = await db
    .from('weddings')
    .select('status,published_design_version_id,published_at')
    .eq('id', design.wedding_id)
    .maybeSingle()
    .throwOnError();
  if (wedding?.status !== 'published' || !wedding.published_design_version_id) {
    return null;
  }
  return {
    versionId: wedding.published_design_version_id,
    publishedAt: wedding.published_at,
  };
}

async function loadCreatorAttribution(
  db: ReturnType<typeof createSupabaseAdminClient>,
  creatorId: string | null,
) {
  if (!creatorId) return { displayName: null, avatarUrl: null };
  const { data: profile } = await db
    .from('profiles')
    .select('display_name,avatar_url')
    .eq('id', creatorId)
    .maybeSingle()
    .throwOnError();
  return {
    displayName: profile?.display_name ?? null,
    avatarUrl: profile?.avatar_url ?? null,
  };
}

function buildGalleryDetail(
  design: DesignRow,
  version: {
    id: string;
    google_fonts_json: unknown;
    theme_config_json?: unknown;
    sanitizer_version: string;
  },
  publishedAt: string | null,
  creator: { displayName: string | null; avatarUrl: string | null },
): GalleryDesignDetail {
  const kind = design.kind === 'studio' ? 'studio' : 'community';
  const tier = design.tier === 'exclusive' ? 'exclusive' : 'open';
  return {
    designId: design.id,
    designVersionId: version.id,
    kind,
    name: design.name,
    tier,
    studioPriceIdr: Number(design.studio_price_idr ?? 0),
    remixCount: Number(design.remix_count ?? 0),
    creatorDisplayName: creator.displayName,
    creatorAvatarUrl: creator.avatarUrl,
    publishedAt,
    googleFonts: parseGoogleFonts(version.google_fonts_json),
    themeConfig: resolveThemeConfig(version.theme_config_json),
    sanitizerVersion: version.sanitizer_version,
    canRemix: kind === 'studio' || tier === 'open',
  };
}

async function loadPublicGalleryDesignDetail(
  designId: string,
): Promise<GalleryDesignDetail | null> {
  'use cache: remote';
  cacheTag(cacheTags.galleryDesign(designId));

  const db = createSupabaseAdminClient();
  const { data: design } = await db
    .from('designs')
    .select(DESIGN_DETAIL_COLUMNS)
    .eq('id', designId)
    .maybeSingle()
    .throwOnError();

  const published = design ? await resolvePublishedVersion(db, design) : null;
  if (!design || !published) {
    cacheLife('minutes');
    return null;
  }

  const { data: version } = await db
    .from('design_versions')
    .select(
      'id,design_id,google_fonts_json,theme_config_json,sanitizer_version',
    )
    .eq('id', published.versionId)
    .maybeSingle()
    .throwOnError();

  if (version?.design_id !== design.id) {
    cacheLife('minutes');
    return null;
  }

  cacheTag(cacheTags.designVersion(version.id));
  cacheLife('days');

  const creator = await loadCreatorAttribution(db, design.creator_id);
  return buildGalleryDetail(design, version, published.publishedAt, creator);
}

export async function getPublicGalleryDesignDetail(
  designId: string,
): Promise<GalleryDesignDetail | null> {
  if (!uuidSchema.safeParse(designId).success) return null;
  return loadPublicGalleryDesignDetail(designId);
}
