import { getWedding } from '@/lib/auth/session';
import { redirect } from 'next/navigation';

export default async function LegacyContent({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/content'>) {
  const { weddingId } = await params;
  await getWedding(weddingId);
  redirect(`/dashboard/weddings/${weddingId}/hero`);
}
