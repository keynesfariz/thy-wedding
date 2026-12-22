import { publishedPage } from '@/lib/invitation/availability';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

const PUBLISHED_WEDDING_PATH = /^\/wedding\/[^/]+(?:\/.*)?$/;
const PRIVATE_PREVIEW = /^\/preview\/(?:weddings|canvas)(?:\/|$)/;
const GALLERY_PREVIEW_PATH = /^\/preview\/gallery(?:\/|$)/;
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

function galleryPreviewResponse(request: NextRequest) {
  const nonce = crypto.randomUUID();
  const dev = process.env.NODE_ENV === 'development';
  const origin = request.nextUrl.origin;
  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${origin} ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'`} https://fonts.googleapis.com`,
    `font-src 'self' ${origin} https://fonts.gstatic.com`,
    `img-src 'self' ${origin}`,
    "frame-src 'none'",
    "connect-src 'self'" + (dev ? ' ws: wss:' : ''),
  ].join('; ');
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);
  const thumbMatch =
    request.nextUrl.searchParams.get('thumb') === '1'
      ? /^\/preview\/gallery\/([^/]+)$/.exec(request.nextUrl.pathname)
      : null;
  const response = thumbMatch
    ? NextResponse.rewrite(
        new URL(`/api/gallery-thumb/${thumbMatch[1]}`, request.url),
        { request },
      )
    : NextResponse.next({ request });
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  return response;
}

async function privatePreviewResponse(
  request: NextRequest,
  supabaseEnv: { url: string; key: string },
) {
  const nonce = crypto.randomUUID();
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'self'",
    `script-src 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : "'nonce-" + nonce + "'"} https://fonts.googleapis.com`,
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' https://tile.openstreetmap.org " +
      new URL(supabaseEnv.url).origin,
    'frame-src https://player.vimeo.com https://www.youtube.com',
    "connect-src 'self'" + (dev ? ' ws: wss:' : ''),
  ].join('; ');
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);
  const response = await sessionResponse(request, supabaseEnv);
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Frame-Options', 'SAMEORIGIN');
  response.headers.set('Referrer-Policy', 'no-referrer');
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (PUBLISHED_WEDDING_PATH.test(pathname)) return publishedWedding(request);
  if (GALLERY_PREVIEW_PATH.test(pathname)) {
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
