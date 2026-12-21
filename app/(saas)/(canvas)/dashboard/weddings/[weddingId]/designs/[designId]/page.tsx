import { loadStudio } from '@/lib/designs/studio';
import { Studio } from '@/components/canvas/studio';

export const instant = false;
export default async function DesignCanvasPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/designs/[designId]'>) {
  const { weddingId, designId } = await params;
  const studio = await loadStudio(weddingId, designId);
  return <Studio studio={studio} key={designId} />;
}
