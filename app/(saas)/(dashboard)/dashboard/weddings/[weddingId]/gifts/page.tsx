import { GiftsPrototype } from '@/components/content/gifts-prototype';
import { loadFeatureContext } from '../content-loader';

export default async function GiftsPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, media } = await loadFeatureContext(
    weddingId,
    'cash_fund_registry',
  );
  const { data } = await db
    .from('weddings')
    .select('gifts_config')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  return (
    <GiftsPrototype initialConfig={data.gifts_config} mediaUrls={media.urls} />
  );
}
