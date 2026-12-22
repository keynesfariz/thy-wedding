import { z } from 'zod';
import { isRemixTriggerParam } from '@/lib/gallery/remix';

const uuidSchema = z.uuid();
const GALLERY_DETAIL_PATTERN = /^\/gallery\/([^/]+)$/;

function extractGalleryRemixDesignId(url: URL | null): string | null {
  if (!url) return null;
  const match = GALLERY_DETAIL_PATTERN.exec(url.pathname);
  if (!match) return null;
  const parsed = uuidSchema.safeParse(match[1]);
  if (!parsed.success) return null;
  const hasTrigger = isRemixTriggerParam({
    remix: url.searchParams.get('remix') ?? undefined,
    action: url.searchParams.get('action') ?? undefined,
  });
  return hasTrigger ? parsed.data.toLowerCase() : null;
}

function safeTarget(next: string | null) {
  if (!next?.startsWith('/')) return null;
  try {
    const url = new URL(next, 'https://internal.invalid');
    if (
      url.origin !== 'https://internal.invalid' ||
      url.pathname.startsWith('//') ||
      decodeURIComponent(next).startsWith('//') ||
      /[\\\p{Cc}]/u.test(decodeURIComponent(next))
    )
      return null;
    return url;
  } catch {
    return null;
  }
}

function resolveRemixParam(
  params: URLSearchParams,
  next: URL | null,
  onboard: boolean,
): string | null {
  if (onboard) {
    const galleryDesignId = extractGalleryRemixDesignId(next);
    if (galleryDesignId) return galleryDesignId;
    const explicit = params.get('remix') ?? next?.searchParams.get('remix');
    return explicit && explicit !== '1' ? explicit : null;
  }
  return params.get('remix') ?? next?.searchParams.get('remix') ?? null;
}

export function destination(params: URLSearchParams, first: boolean) {
  const next = safeTarget(params.get('next'));
  const onboard = first && !/^\/invites\/[^/]+$/.test(next?.pathname ?? '');
  const target =
    onboard || !next
      ? new URL(
          onboard ? '/onboarding' : '/dashboard',
          'https://internal.invalid',
        )
      : next;
  const features = params.get('features') ?? next?.searchParams.get('features');
  if (features) target.searchParams.set('features', features);
  const remix = resolveRemixParam(params, next, onboard);
  if (remix) target.searchParams.set('remix', remix);
  return target.pathname + target.search + target.hash;
}
