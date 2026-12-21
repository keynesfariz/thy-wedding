import { showPreview } from '../show';
export const instant = false;
export default async function PreviewCanvas({
  searchParams,
}: PageProps<'/preview/canvas'>) {
  return showPreview(await searchParams);
}
