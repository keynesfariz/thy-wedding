import type { Page } from '@/lib/invitation/model';

export function previewLink(
  weddingId: string | null,
  versionId: string,
  demo: boolean,
  page: Page,
) {
  const params = new URLSearchParams({
    versionId,
    mode: demo ? 'demo' : 'full',
    page,
  });
  if (!weddingId) return '/preview/canvas?' + params;
  return '/preview/weddings/' + encodeURIComponent(weddingId) + '?' + params;
}
