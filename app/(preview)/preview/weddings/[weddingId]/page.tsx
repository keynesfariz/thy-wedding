import { showPreview } from '../../show';
export const instant = false;
export default async function PreviewWedding({
  params,
  searchParams,
}: PageProps<'/preview/weddings/[weddingId]'>) {
  return showPreview({ ...(await searchParams), ...(await params) });
}
