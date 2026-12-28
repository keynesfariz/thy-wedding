import { PageHeader } from '@/components/saas-page-header';
import { VideoEmbedSection } from '@/components/content/sections';
import { FeatureSettingsCard } from '@/components/content/features';
import { loadFeatureContext } from '../content-loader';

export default async function VideoEmbedPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, owner, media, feature } = await loadFeatureContext(
    weddingId,
    'video_embed',
  );
  const { data } = await db
    .from('weddings')
    .select('video_embed')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Video Embed"
        description="Add a YouTube or Vimeo link and choose where it appears."
      />
      <VideoEmbedSection videoEmbed={data.video_embed} weddingId={weddingId} />
      <FeatureSettingsCard item={feature} media={media} owner={owner} />
    </section>
  );
}
