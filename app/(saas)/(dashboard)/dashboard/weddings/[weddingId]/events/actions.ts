'use server';
import { refresh } from 'next/cache';
import { z } from 'zod';
import { getWedding } from '@/lib/auth/session';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { invalidateImmediate, cacheTags } from '@/lib/cache/tags';
import {
  core,
  sections,
  meal,
  dress,
  labels,
  photoIds,
} from '@/lib/events/schema';

import type { Change } from './types';
type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;
async function attire(
  db: DB,
  wedding: string,
  event: string | undefined,
  value: unknown,
) {
  const next = dress.nullable().parse(value);
  const ids = photoIds(next);
  if (ids.length) {
    const { data } = await db
      .from('media_assets')
      .select('id')
      .eq('wedding_id', wedding)
      .eq('status', 'ready')
      .eq('category', 'dress_code')
      .eq('bucket_id', 'wedding-media')
      .in('id', ids)
      .throwOnError();
    if (data.length !== ids.length) throw Error('Invalid photos');
  }
  if (event)
    await db
      .from('occasions')
      .update({ dress_code: next })
      .eq('wedding_id', wedding)
      .eq('id', event)
      .select('id')
      .single()
      .throwOnError();
  else
    await db
      .from('weddings')
      .update({ default_dress_code: next })
      .eq('id', wedding)
      .select('id')
      .single()
      .throwOnError();
}
async function saveMeal(
  db: DB,
  wedding_id: string,
  occasion_id: string,
  change: Change,
) {
  const query = () => db.from('occasion_meal_options');
  if (change.kind === 'removeMeal') {
    await query()
      .delete()
      .eq('wedding_id', wedding_id)
      .eq('occasion_id', occasion_id)
      .eq('id', z.uuid().parse(change.option))
      .select('id')
      .single()
      .throwOnError();
    return;
  }

  const fields = meal.parse(change.value);
  if (change.option) {
    await query()
      .update(fields)
      .eq('wedding_id', wedding_id)
      .eq('occasion_id', occasion_id)
      .eq('id', z.uuid().parse(change.option))
      .select('id')
      .single()
      .throwOnError();
  } else {
    const { data } = await query()
      .select('sort_order')
      .eq('wedding_id', wedding_id)
      .eq('occasion_id', occasion_id)
      .order('sort_order', { ascending: false })
      .limit(1)
      .throwOnError();
    await query()
      .insert({
        ...fields,
        wedding_id,
        occasion_id,
        sort_order: nextOrder(data),
      })
      .select('id')
      .single()
      .throwOnError();
  }
}
function nextOrder(rows: { sort_order: number }[]) {
  return (rows[0]?.sort_order ?? -1) + 1;
}
async function apply(db: DB, id: string, zone: string, change: Change) {
  const event = z.uuid().optional().parse(change.event);
  const occasions = () => db.from('occasions');
  const update = (
    fields: Parameters<ReturnType<typeof occasions>['update']>[0],
  ) =>
    occasions()
      .update(fields)
      .eq('wedding_id', id)
      .eq('id', z.uuid().parse(event))
      .select('id')
      .single()
      .throwOnError();
  if (event)
    await occasions()
      .select('id')
      .eq('wedding_id', id)
      .eq('id', event)
      .single()
      .throwOnError();

  const block = () => {
    const key = z
      .enum(['rundown_items', 'information_items', 'travel_blocks'])
      .parse(change.kind);
    return update({ [key]: sections[key].parse(change.value) });
  };
  const choice = () => saveMeal(db, id, z.uuid().parse(event), change);
  const commands = {
    create: async () => {
      const { data } = await occasions()
        .select('sort_order')
        .eq('wedding_id', id)
        .order('sort_order', { ascending: false })
        .limit(1)
        .throwOnError();
      return occasions()
        .insert({
          ...core(zone).parse(change.value),
          wedding_id: id,
          sort_order: nextOrder(data),
        })
        .select('id')
        .single()
        .throwOnError();
    },
    core: () => update(core(zone).parse(change.value)),
    order: () =>
      db
        .rpc('reorder_events', {
          p_wedding_id: id,
          p_occasion_id: event,
          p_ids: z.array(z.uuid()).parse(change.ids),
        })
        .throwOnError(),
    delete: () =>
      occasions()
        .delete()
        .eq('wedding_id', id)
        .eq('id', z.uuid().parse(event))
        .select('id')
        .single()
        .throwOnError(),
    pin: () =>
      db
        .from('weddings')
        .update({ primary_countdown_occasion_id: event ?? null })
        .eq('id', id)
        .select('id')
        .single()
        .throwOnError(),
    labels: () =>
      db
        .from('weddings')
        .update({ occasion_labels: labels.parse(change.value) })
        .eq('id', id)
        .select('id')
        .single()
        .throwOnError(),
    dress: () => attire(db, id, event, change.value),
    meal: choice,
    removeMeal: choice,
    rundown_items: block,
    information_items: block,
    travel_blocks: block,
  };
  if (!Object.hasOwn(commands, change.kind)) throw Error();
  if (change.kind === 'create') return (await commands.create()).data.id;
  await commands[change.kind]();
}
export async function saveEvents(id: string, change: Change) {
  const { wedding } = await getWedding(id);
  const db = await createSupabaseServerClient();
  try {
    const created = await apply(db, id, wedding.default_timezone, change);
    invalidateImmediate([
      cacheTags.wedding(id),
      cacheTags.weddingSlug(wedding.slug),
    ]);
    refresh();
    return { created };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      return { error: [issue.path.join(' '), issue.message].join(' ') };
    }
    if ((error as { code: string }).code === '23503')
      return {
        error:
          'Move or delete scoped FAQs in Content & Layout before deleting this event.',
      };
    return { error: 'Could not save. Refresh and try again.' };
  }
}
