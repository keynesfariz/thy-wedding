import {
  checkRateLimit,
  hashClientIp,
  createRateLimitResponse,
} from '@/lib/rate-limit';
import { validate } from 'uuid';
import {
  getPublicDesignVersionCss,
  getPrivateDesignVersionCss,
} from '@/lib/design-css';

const noSniff = { 'X-Content-Type-Options': 'nosniff' };
async function miss(request: Request) {
  const limit = await checkRateLimit(
    'designCssMiss',
    hashClientIp(request.headers),
  );
  if (limit.success)
    return new Response(null, {
      status: 404,
      headers: { ...noSniff, 'Cache-Control': 'no-store' },
    });
  const response = createRateLimitResponse(limit);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}

const cssHeaders = { ...noSniff, 'Content-Type': 'text/css; charset=utf-8' };

function matches(request: Request, etag: string) {
  return request.headers
    .get('if-none-match')
    ?.split(',')
    .some((value) => {
      const tag = value.trim();
      return tag === '*' || tag === etag || tag === etag.slice(2);
    });
}
export async function GET(
  request: Request,
  { params }: { params: Promise<{ versionId: string }> },
) {
  const versionId = (await params).versionId.toLowerCase();
  if (!validate(versionId)) return miss(request);
  const published = await getPublicDesignVersionCss(versionId);
  if (published) {
    const etag = 'W/"' + versionId + '-s' + published.sanitizer_version + '"';
    const headers = {
      ...cssHeaders,
      ETag: etag,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    };
    return matches(request, etag)
      ? new Response(null, { status: 304, headers })
      : new Response(published.sanitized_css, { headers });
  }
  const draft = await getPrivateDesignVersionCss(versionId);
  if (draft)
    return new Response(draft.sanitized_css, {
      headers: {
        ...cssHeaders,
        'Cache-Control': 'private, no-store',
        Vary: 'Cookie',
      },
    });
  return miss(request);
}
