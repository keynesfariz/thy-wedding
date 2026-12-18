// Proxy and App Router may be bundled separately in the same Node process.
const runtime = globalThis as typeof globalThis & {
  missingWeddingSlugs?: Map<string, number>;
};
const misses = (runtime.missingWeddingSlugs ??= new Map<string, number>());
const prefix = 'wedding-slug:';

export function recentlyMissing(slug: string) {
  return (misses.get(prefix + slug) ?? 0) > Date.now();
}
export function rememberMissing(slug: string) {
  if (misses.size >= 2048) misses.delete(misses.keys().next().value!);
  misses.set(prefix + slug, Date.now() + 30_000);
}
export function forgetMissing(tag: string) {
  misses.delete(tag);
}
