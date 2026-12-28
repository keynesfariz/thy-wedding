import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { storage as weddingStorage } from './storage';

export async function loadFeatureContext(
  weddingId: string,
  featureKey: string,
) {
  const { role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const [{ urls }, { data: feature }] = await Promise.all([
    weddingStorage(weddingId),
    db
      .from('wedding_features')
      .select('*')
      .eq('wedding_id', weddingId)
      .eq('feature_key', featureKey)
      .maybeSingle()
      .throwOnError(),
  ]);
  return {
    db,
    owner: role === 'owner',
    media: { weddingId, urls },
    feature,
  };
}

export async function loadFeaturesContext(
  weddingId: string,
  featureKeys?: readonly string[],
) {
  const { role } = await getWedding(weddingId);
  const db = await createSupabaseServerClient();
  const baseQuery = db
    .from('wedding_features')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('sort_order');
  const query = featureKeys
    ? baseQuery.in('feature_key', [...featureKeys])
    : baseQuery;
  const [{ urls }, { data: items }] = await Promise.all([
    weddingStorage(weddingId),
    query.throwOnError(),
  ]);
  return {
    db,
    owner: role === 'owner',
    media: { weddingId, urls },
    items,
  };
}
