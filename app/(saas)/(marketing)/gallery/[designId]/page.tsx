import { Suspense } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GalleryPreviewStage } from '@/components/gallery/gallery-preview-stage';
import { Skeleton } from '@/components/ui/skeleton';
import { getPublicGalleryDesignDetail } from '@/lib/gallery/data';

export function generateStaticParams() {
  return [{ designId: '__placeholder__' }];
}

export async function generateMetadata({
  params,
}: PageProps<'/gallery/[designId]'>): Promise<Metadata> {
  const { designId } = await params;
  const design =
    designId === '__placeholder__'
      ? null
      : await getPublicGalleryDesignDetail(designId);
  if (!design) return { title: 'Design Preview | ThyWedding' };
  return {
    title: `${design.name} | Shared Gallery | ThyWedding`,
    description: `Preview ${design.name} across Home, Events, RSVP, Gifts, and FAQ with anonymized Jane & John Doe demo content.`,
  };
}

async function GalleryDesignDetailContent({
  params,
}: {
  params: Promise<{ designId: string }>;
}) {
  const { designId } = await params;
  if (designId === '__placeholder__') notFound();
  const design = await getPublicGalleryDesignDetail(designId);
  if (!design) notFound();
  return <GalleryPreviewStage design={design} />;
}

export default function SharedGalleryDesignPage({
  params,
}: PageProps<'/gallery/[designId]'>) {
  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-8">
      <Suspense fallback={<Skeleton className="h-205 w-full" />}>
        <GalleryDesignDetailContent params={params} />
      </Suspense>
    </section>
  );
}
