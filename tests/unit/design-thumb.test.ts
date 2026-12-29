import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGetUser = vi.hoisted(() => vi.fn());
const mockFrom = vi.hoisted(() => vi.fn());

vi.mock('@/lib/supabase/server', () => ({
  createSupabaseServerClient: vi.fn(async () => ({
    auth: { getUser: mockGetUser },
    from: mockFrom,
  })),
}));

import { GET } from '@/app/api/designs/[versionId]/thumb/route';

const VERSION_ID = '01950000-0000-7000-8000-000000000010';
const DESIGN_ID = '01950000-0000-7000-8000-000000000001';

function mockVersionQuery(result: { data: unknown; error: unknown }) {
  const chain = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue(result),
  };
  mockFrom.mockReturnValueOnce(chain);
  return chain;
}

describe('GET /api/designs/[versionId]/thumb', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 with private no-store headers when unauthenticated', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });

    const response = await GET(
      new NextRequest(`http://localhost:3000/api/designs/${VERSION_ID}/thumb`),
      { params: Promise.resolve({ versionId: VERSION_ID }) },
    );

    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('vary')).toBe('Cookie');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns 404 when versionId is not a valid UUID', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000099' } },
    });

    const response = await GET(
      new NextRequest('http://localhost:3000/api/designs/not-a-uuid/thumb'),
      { params: Promise.resolve({ versionId: 'not-a-uuid' }) },
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('returns 404 when the authenticated user cannot access the private design version', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000099' } },
    });
    mockVersionQuery({ data: null, error: null });

    const response = await GET(
      new NextRequest(`http://localhost:3000/api/designs/${VERSION_ID}/thumb`),
      { params: Promise.resolve({ versionId: VERSION_ID }) },
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('vary')).toBe('Cookie');
  });

  it('returns script-free anonymized HTML with inlined sanitized CSS and theme attributes for authorized members', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: '01950000-0000-7000-8000-000000000099' } },
    });
    mockVersionQuery({
      data: {
        id: VERSION_ID,
        sanitized_css: '#tw-hero { color: #2b2118; }',
        google_fonts_json: ['Cormorant Garamond'],
        theme_config_json: {
          hero: 'editorial-arch',
          motif: 'batik-border',
        },
        designs: {
          id: DESIGN_ID,
          name: 'Private Draft Theme',
        },
      },
      error: null,
    });

    const response = await GET(
      new NextRequest(`http://localhost:3000/api/designs/${VERSION_ID}/thumb`, {
        headers: { 'x-nonce': 'private-nonce-1' },
      }),
      { params: Promise.resolve({ versionId: VERSION_ID }) },
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('vary')).toBe('Cookie');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');

    const html = await response.text();
    expect(html).toContain('Jane &amp; John');
    expect(html).toContain('Private Draft Theme');
    expect(html).toContain('nonce="private-nonce-1"');
    expect(html).toContain('#tw-hero { color: #2b2118; }');
    expect(html).toContain('data-tw-hero="editorial-arch"');
    expect(html).toContain('data-tw-motif="batik-border"');
    expect(html).not.toContain('<script');
    expect(html).not.toContain(`/api/designs/${VERSION_ID}/style.css`);
  });
});
