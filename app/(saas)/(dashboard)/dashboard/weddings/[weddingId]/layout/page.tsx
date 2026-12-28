import { PageHeader } from '@/components/saas-page-header';
import { Features } from '@/components/content/features';
import { loadFeaturesContext } from '../content-loader';

export default async function HomeOrderPage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { owner, media, items } = await loadFeaturesContext(weddingId);

  return (
    <section className="flex min-w-0 flex-col gap-5">
      <PageHeader
        title="Home Order & Features"
        description="Reorder Home sections and control visibility across invitation features."
      />
      <Features media={media} items={items} owner={owner} />
    </section>
  );
}
