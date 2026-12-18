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
  for (const key of ['features', 'remix']) {
    const value = params.get(key) ?? next?.searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  return target.pathname + target.search + target.hash;
}
