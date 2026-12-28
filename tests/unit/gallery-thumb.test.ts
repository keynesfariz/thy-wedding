import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetDetail = vi.hoisted(() => vi.fn());

vi.mock('@/lib/gallery/data', () => ({
  getPublicGalleryDesignDetail: mockGetDetail,
}));

import { GET } from '@/app/api/gallery-thumb/[designId]/route';

describe('GET /api/gallery-thumb/[designId]', () => {
  beforeEach(() => {
    mockGetDetail.mockReset();
  });

  it('returns 404 when the design is not publicly previewable', async () => {
    mockGetDetail.mockResolvedValue(null);
    const response = await GET(
      new NextRequest('http://localhost:3000/api/gallery-thumb/missing'),
      { params: Promise.resolve({ designId: 'missing' }) },
    );
    expect(response.status).toBe(404);
  });

  it('returns script-free anonymized Jane & John Doe HTML with CSP nonce and design CSS', async () => {
    mockGetDetail.mockResolvedValue({
      designId: '01950000-0000-7000-8000-000000000001',
      designVersionId: '01950000-0000-7000-8000-000000000010',
      name: 'Silk Editorial',
      googleFonts: ['Cormorant Garamond'],
    });
    const request = new NextRequest(
      'http://localhost:3000/api/gallery-thumb/01950000-0000-7000-8000-000000000001',
      { headers: { 'x-nonce': 'test-nonce-123' } },
    );
    const response = await GET(request, {
      params: Promise.resolve({
        designId: '01950000-0000-7000-8000-000000000001',
      }),
    });

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const html = await response.text();
    expect(html).toContain('Jane &amp; John');
    expect(html).toContain('nonce="test-nonce-123"');
    expect(html).toContain(
      '/api/designs/01950000-0000-7000-8000-000000000010/style.css',
    );
    expect(html).not.toContain('<script');
    expect(html).not.toContain('@import');
    expect(html).toContain('@layer ui-sdk, tw-base, tw-variants;');
    expect(html).toContain('@layer tw-base');
    expect(html).toContain('@layer tw-variants');
    expect(html).toContain('data-tw-hero="split"');
    expect(html).toContain('data-tw-motif="none"');
  });

  it('renders custom themeConfig data-tw-* attributes on the thumbnail root', async () => {
    mockGetDetail.mockResolvedValue({
      designId: '01950000-0000-7000-8000-000000000001',
      designVersionId: '01950000-0000-7000-8000-000000000010',
      name: 'Batik Arch',
      googleFonts: [],
      themeConfig: {
        hero: 'editorial-arch',
        header: 'editorial-left',
        cards: 'framed',
        nav: 'floating-pill',
        motif: 'batik-border',
        motion: 'subtle',
      },
    });
    const response = await GET(
      new NextRequest(
        'http://localhost:3000/api/gallery-thumb/01950000-0000-7000-8000-000000000001',
      ),
      {
        params: Promise.resolve({
          designId: '01950000-0000-7000-8000-000000000001',
        }),
      },
    );
    const html = await response.text();
    expect(html).toContain('data-tw-hero="editorial-arch"');
    expect(html).toContain('data-tw-header="editorial-left"');
    expect(html).toContain('data-tw-cards="framed"');
    expect(html).toContain('data-tw-nav="floating-pill"');
    expect(html).toContain('data-tw-motif="batik-border"');
    expect(html).toContain('data-tw-motion="subtle"');
  });
});
