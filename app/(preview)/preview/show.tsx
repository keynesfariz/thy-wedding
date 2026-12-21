import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { loadPreview } from '@/lib/designs/preview';
import { PreviewInvitation } from '@/components/invitation/preview-invitation';
import { PreviewInteractions } from '@/components/invitation/preview-interactions';
import { pageFeature } from '@/lib/invitation/pages';
import './feedback.css';

const input = z.object({
  weddingId: z.uuid().optional(),
  versionId: z.uuid().optional(),
  mode: z.enum(['demo', 'full', 'real']).default('full'),
  page: z
    .enum(Object.keys(pageFeature) as (keyof typeof pageFeature)[])
    .default('home'),
});

export async function showPreview(query: Record<string, unknown>) {
  const params = input.safeParse(query);
  if (!params.success) notFound();
  const { weddingId, versionId, mode, page } = params.data;
  const preview = await loadPreview(
    weddingId ?? null,
    versionId,
    mode === 'demo',
  );
  return (
    <PreviewInteractions key={page}>
      <PreviewInvitation
        nonce={(await headers()).get('x-nonce') ?? ''}
        {...preview}
        page={page}
        now={Date.now()}
      />
    </PreviewInteractions>
  );
}
