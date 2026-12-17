import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLISHED_WEDDING_PATH = /^\/wedding\/[^/]+(?:\/.*)?$/;
const PUBLIC_PREVIEW_GALLERY_PATH = /^\/preview\/gallery(?:\/.*)?$/;

function getSupabaseEnv(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    return null;
  }

  return { url, key };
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

  if (PUBLIC_PREVIEW_GALLERY_PATH.test(pathname)) {
    return NextResponse.next();
  }

  const supabaseEnv = getSupabaseEnv();
  if (!supabaseEnv) {
    return NextResponse.next();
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
    await supabase.auth.getClaims();
  } catch {
    // Allow public/SaaS pages to render cleanly if auth refresh cannot reach Supabase.
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon\\.ico|sitemap\\.xml|robots\\.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
};
