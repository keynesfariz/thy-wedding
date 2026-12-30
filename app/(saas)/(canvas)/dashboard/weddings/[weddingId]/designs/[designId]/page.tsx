import { loadStudio } from '@/lib/designs/studio';
import { CanvasPrototype } from '@/components/canvas/canvas-prototype';

export const instant = false;
export default async function DesignCanvasPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/designs/[designId]'>) {
  const { weddingId, designId } = await params;
  const studio = await loadStudio(weddingId, designId);
  return <CanvasPrototype studio={studio} key={designId} />;
}
