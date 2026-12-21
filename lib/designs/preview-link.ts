import type { Page } from '@/lib/invitation/model';

export function previewLink(
  weddingId: string,
  versionId: string,
  demo: boolean,
  page: Page,
) {
  const params = new URLSearchParams({
    versionId,
    mode: demo ? 'demo' : 'full',
    page,
  });
  return '/preview/weddings/' + encodeURIComponent(weddingId) + '?' + params;
}
