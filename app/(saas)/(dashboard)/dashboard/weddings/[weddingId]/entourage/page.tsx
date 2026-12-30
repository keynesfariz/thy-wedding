import {
  EntouragePrototype,
  type PrototypeEntourageMember,
} from '@/components/content/entourage-prototype';
import { entourage } from '@/lib/content/schema';
import { loadFeatureContext } from '../content-loader';

export default async function EntouragePage({
  params,
}: {
  params: Promise<{ weddingId: string }>;
}) {
  const { weddingId } = await params;
  const { db, media } = await loadFeatureContext(weddingId, 'entourage');
  const { data } = await db
    .from('weddings')
    .select('entourage')
    .eq('id', weddingId)
    .single()
    .throwOnError();

  const parsed = entourage.safeParse(data.entourage);
  const initialMembers: PrototypeEntourageMember[] = parsed.success
    ? parsed.data.map((item) => ({
        id: item.id,
        name: item.name,
        role: item.role,
        photoMediaId: item.photo_media_id ?? null,
        photoUrl: item.photo_media_id
          ? (media.urls[item.photo_media_id] ?? null)
          : null,
      }))
    : [];

  return <EntouragePrototype initialMembers={initialMembers} media={media} />;
}
