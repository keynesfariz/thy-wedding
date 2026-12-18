import { publishedPage } from '@/lib/invitation/availability';
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

const PUBLISHED_WEDDING_PATH = /^\/wedding\/[^/]+(?:\/.*)?$/;
const SESSIONLESS_PATH = /^\/(?:preview\/gallery|api)(?:\/|$)/;

function copyCookies(from: NextResponse, to: NextResponse) {
  for (const cookie of from.cookies.getAll()) to.cookies.set(cookie);
  return to;
}

function signedOut(request: NextRequest, response = NextResponse.next()) {
  const { pathname, search } = request.nextUrl;
  if (!/^\/(dashboard|onboarding|admin)(?:\/|$)/.test(pathname))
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

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname } = request.nextUrl;
  if (PUBLISHED_WEDDING_PATH.test(pathname)) return publishedWedding(request);
  if (SESSIONLESS_PATH.test(pathname)) return NextResponse.next();

  const supabaseEnv = getOptionalSupabasePublicEnv();
  if (!supabaseEnv) {
    return signedOut(request);
  }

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
