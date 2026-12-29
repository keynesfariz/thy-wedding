import type { NextRequest } from 'next/server';
import { loadStructuralCss } from '@/lib/designs/structural-css';
import { renderThumbHtml } from '@/lib/designs/thumb-html';
import { getPublicGalleryDesignDetail } from '@/lib/gallery/data';

export async function GET(
  request: NextRequest,
  context: RouteContext<'/api/gallery-thumb/[designId]'>,
): Promise<Response> {
  const { designId } = await context.params;
  const design = await getPublicGalleryDesignDetail(designId);
  if (!design) {
    return new Response('Not Found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  const baseCss = await loadStructuralCss();
  const html = renderThumbHtml(
    design,
    request.headers.get('x-nonce') ?? '',
    baseCss,
  );
  return new Response(html, {
    status: 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}
