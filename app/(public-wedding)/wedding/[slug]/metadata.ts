import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublishedWeddingBySlug } from '@/lib/invitation/public';
import { couple, weddingDate } from '@/components/invitation/chrome';

export function generateStaticParams() {
  return [{ slug: '__placeholder__' }];
}

export async function generateMetadata({
  params,
}: PageProps<'/wedding/[slug]'>): Promise<Metadata> {
  const wedding = await requireWedding(params);
  const title = couple(wedding);
  const description = weddingDate(wedding);
  const image =
    wedding.media[wedding.og_image_media_id ?? ''] ||
    wedding.media[wedding.hero_media_id ?? ''];
  return {
    title,
    description,
    openGraph: { title, description, images: image ? [image] : [] },
  };
}

export async function requireWedding(params: Promise<{ slug: string }>) {
  const { slug } = await params;
  if (slug === '__placeholder__') notFound();
  const wedding = await getPublishedWeddingBySlug(slug);
  if (!wedding) notFound();
  return wedding;
}
