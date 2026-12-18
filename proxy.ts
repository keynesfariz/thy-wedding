import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getOptionalSupabasePublicEnv } from '@/lib/supabase/env';

const PUBLISHED_WEDDING_PATH = /^\/wedding\/[^/]+(?:\/.*)?$/;
const PUBLIC_PREVIEW_GALLERY_PATH = /^\/preview\/gallery(?:\/.*)?$/;
const API_ROUTE_PATH = /^\/api(?:\/.*)?$/;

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

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, searchParams } = request.nextUrl;

  if (PUBLISHED_WEDDING_PATH.test(pathname)) {
    const response = NextResponse.next();
    response.headers.set('Referrer-Policy', 'no-referrer');

    if (searchParams.has('invite') || searchParams.has('to')) {
      response.headers.set('X-Robots-Tag', 'noindex, nofollow');
    }

    return response;
  }

  if (
    PUBLIC_PREVIEW_GALLERY_PATH.test(pathname) ||
    API_ROUTE_PATH.test(pathname)
  ) {
    return NextResponse.next();
  }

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
