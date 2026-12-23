import { publishedPage } from '@/lib/invitation/availability';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

const PUBLISHED_WEDDING_PATH = /^\/wedding\/[^/]+(?:\/.*)?$/;
const PRIVATE_PREVIEW = /^\/preview\/(?:weddings|canvas)(?:\/|$)/;
const GALLERY_PREVIEW_PATH = /^\/preview\/gallery(?:\/|$)/;
const GALLERY_THUMB_API_PATH = /^\/api\/gallery-thumb\/[^/]+$/;
const API_PATH = /^\/api(?:\/|$)/;

function copyCookies(from: NextResponse, to: NextResponse) {
  for (const cookie of from.cookies.getAll()) to.cookies.set(cookie);
  return to;
}

function signedOut(request: NextRequest, response = NextResponse.next()) {
  const { pathname, search } = request.nextUrl;
  if (
    !/^\/(dashboard|onboarding|admin)(?:\/|$)/.test(pathname) &&
    !PRIVATE_PREVIEW.test(pathname)
  )
    return response;
  const login = new URL('/login', request.url);
  login.searchParams.set('next', pathname + search);
  return copyCookies(response, NextResponse.redirect(login));
}

// Next 16.5.2 can embed the first visit's query in a cached full-page Flight
// payload. Keep page-segment prefetching and direct navigations available.
function weddingResponse(request: NextRequest) {
  const headers = request.headers;
  const segment = headers.get('next-router-segment-prefetch');
  if (
    headers.get('next-router-prefetch') === '1' &&
    (!segment || segment === '/_full')
  )
    return new NextResponse(null, {
      status: 204,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  return NextResponse.next();
}
async function publishedWedding(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  const response = (await publishedPage(pathname))
    ? weddingResponse(request)
    : new NextResponse('Not Found', {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      });
  response.headers.set('Referrer-Policy', 'no-referrer');
  if (searchParams.has('invite') || searchParams.has('to')) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow');
  }
  return response;
}

function buildPreviewCsp(
  nonce: string,
  options: {
    styleExtra?: string;
    fontExtra?: string;
    imgSrc: string;
    frameSrc: string;
  },
) {
  const dev = process.env.NODE_ENV === 'development';
  const styleToken = dev ? "'unsafe-inline'" : `'nonce-${nonce}'`;
  const styleExtra = options.styleExtra ? ` ${options.styleExtra}` : '';
  const fontExtra = options.fontExtra ? ` ${options.fontExtra}` : '';
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self'${styleExtra} ${styleToken} https://fonts.googleapis.com`,
    `font-src 'self'${fontExtra} https://fonts.gstatic.com`,
    `img-src ${options.imgSrc}`,
    `frame-src ${options.frameSrc}`,
    "connect-src 'self'" + (dev ? ' ws: wss:' : ''),
  ].join('; ');
}

function applyPreviewCsp(request: NextRequest, csp: string, nonce: string) {
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);
}

function attachPreviewHeaders(response: NextResponse, csp: string) {
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return response;
}

function galleryPreviewResponse(request: NextRequest) {
  const nonce = crypto.randomUUID();
  const origin = request.nextUrl.origin;
  const csp = buildPreviewCsp(nonce, {
    styleExtra: origin,
    fontExtra: origin,
    imgSrc: `'self' ${origin}`,
    frameSrc: "'none'",
  });
  applyPreviewCsp(request, csp, nonce);
  const thumbParam = request.nextUrl.searchParams
    .get('thumb')
    ?.trim()
    .toLowerCase();
  const thumbMatch =
    thumbParam === '1' || thumbParam === 'true'
      ? /^\/preview\/gallery\/([^/]+)$/.exec(request.nextUrl.pathname)
      : null;
  const response = thumbMatch
    ? NextResponse.rewrite(
        new URL(`/api/gallery-thumb/${thumbMatch[1]}`, request.url),
        { request },
      )
    : NextResponse.next({ request });
  return attachPreviewHeaders(response, csp);
}

async function privatePreviewResponse(
  request: NextRequest,
  supabaseEnv: { url: string; key: string },
) {
  const nonce = crypto.randomUUID();
  const csp = buildPreviewCsp(nonce, {
    imgSrc: `'self' https://tile.openstreetmap.org ${new URL(supabaseEnv.url).origin}`,
    frameSrc: 'https://player.vimeo.com https://www.youtube.com',
  });
  applyPreviewCsp(request, csp, nonce);
  const response = attachPreviewHeaders(
    await sessionResponse(request, supabaseEnv),
    csp,
  );
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  // This development-only URL serves static prototype data, never a tenant.
  if (
    process.env.NODE_ENV === 'development' &&
    request.method === 'GET' &&
    pathname === '/dashboard/weddings/event-editor-demo/guests'
  ) {
    const demo = request.nextUrl.clone();
    demo.pathname = '/prototype/event-editor/guests';
    return NextResponse.rewrite(demo);
  }
  if (PUBLISHED_WEDDING_PATH.test(pathname)) return publishedWedding(request);
  if (
    GALLERY_PREVIEW_PATH.test(pathname) ||
    GALLERY_THUMB_API_PATH.test(pathname)
  ) {
    return galleryPreviewResponse(request);
  }
  if (API_PATH.test(pathname)) return NextResponse.next();

  const supabaseEnv = getOptionalSupabasePublicEnv();
  if (!supabaseEnv) {
    return signedOut(request);
  }

  if (PRIVATE_PREVIEW.test(pathname)) {
    return privatePreviewResponse(request, supabaseEnv);
  }
  return sessionResponse(request, supabaseEnv);
}

async function sessionResponse(
  request: NextRequest,
  supabaseEnv: { url: string; key: string },
) {
  const { pathname } = request.nextUrl;
  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseEnv.url, supabaseEnv.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  try {
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) return signedOut(request, response);
    if (
      /^\/admin(?:\/|$)/.test(pathname) &&
      data.claims.app_metadata?.is_saas_admin !== true
    )
      return copyCookies(
        response,
        new NextResponse('Forbidden', { status: 403 }),
      );
  } catch {
    return signedOut(request);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
