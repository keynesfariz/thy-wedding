import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import { FeatureHeader } from '@/components/content/feature-header';
import { VideoEmbedSection } from '@/components/content/sections';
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
      <FeatureHeader
        weddingId={weddingId}
        title="Video Embed"
        description="Add a YouTube or Vimeo link and choose where it appears."
        feature={feature}
        owner={owner}
      />
      <VideoEmbedSection videoEmbed={data.video_embed} weddingId={weddingId} />
      <FeatureDisplaySettings item={feature} media={media} />
    </section>
  );
}
