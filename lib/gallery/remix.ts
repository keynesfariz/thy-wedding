function firstParam(value: string | string[] | undefined): string | null {
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0] ?? null;
  return null;
}

export function buildGalleryRemixLoginUrl(designId: string): string {
  const nextUrl = `/gallery/${encodeURIComponent(designId)}?remix=1`;
  return `/login?next=${encodeURIComponent(nextUrl)}`;
}

export function buildNewWeddingRemixUrl(designId: string): string {
  return `/dashboard/new?remix=${encodeURIComponent(designId)}`;
}

export function isRemixTriggerParam(params: {
  remix?: string | string[];
  action?: string | string[];
}): boolean {
  return (
    firstParam(params.remix) === '1' || firstParam(params.action) === 'remix'
  );
}
