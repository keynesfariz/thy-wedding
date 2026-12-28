import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { PreviewInteractions } from '@/components/invitation/preview-interactions';
import { PreviewInvitation } from '@/components/invitation/preview-invitation';
import { demoWedding } from '@/lib/designs/demo';
import { getPublicGalleryDesignDetail } from '@/lib/gallery/data';
import {
  galleryPreviewLink,
  parseGalleryPreviewParams,
} from '@/lib/gallery/query';
import '../../feedback.css';

export const instant = false;

const DEMO_PREVIEW_NOW = Date.parse('2026-06-01T00:00:00Z');

async function renderGalleryPreview(
  designId: string,
  rawQuery: Record<string, string | string[] | undefined>,
) {
  const { page, thumb } = parseGalleryPreviewParams(rawQuery);
  const design = await getPublicGalleryDesignDetail(designId);
  if (!design) notFound();

  const nonce = (await headers()).get('x-nonce') ?? '';
  const view = thumb
    ? { page: 'home' as const, features: { hero: demoWedding.features.hero } }
    : { page, features: demoWedding.features };
  const wedding = {
    ...demoWedding,
    id: `gallery-preview:${design.designId}`,
    fonts: design.googleFonts,
    theme: design.themeConfig,
    opening_cover_enabled: false,
    features: view.features,
  };

  return (
    <PreviewInteractions key={view.page}>
      <PreviewInvitation
        nonce={nonce}
        wedding={wedding}
        page={view.page}
        now={DEMO_PREVIEW_NOW}
        versionId={design.designVersionId}
        weddingId={null}
        demo
        buildLink={(target) => galleryPreviewLink(design.designId, target)}
      />
    </PreviewInteractions>
  );
}

export default async function PreviewGalleryDesignPage({
  params,
  searchParams,
}: PageProps<'/preview/gallery/[designId]'>) {
  const { designId } = await params;
  return renderGalleryPreview(designId, await searchParams);
}
