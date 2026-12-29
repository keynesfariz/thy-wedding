'use server';
import { verifyMedia } from '@/lib/content/server';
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
import { isFutureStart } from '@/lib/events/countdown';

import type { Change } from './types';
type DB = Awaited<ReturnType<typeof createSupabaseServerClient>>;

class StaleWriteError extends Error {}

const mealSnapshot = z.object({
  label: z.string(),
  description: z.string().nullable(),
  is_active: z.boolean(),
});

type MealFilter<T> = {
  eq(col: 'label', val: string): T;
  eq(col: 'is_active', val: boolean): T;
  eq(col: 'description', val: string): T;
  is(col: 'description', val: null): T;
};

function matchExpectedMeal<T extends MealFilter<T>>(
  query: T,
  expected: z.infer<typeof mealSnapshot>,
): T {
  const next = query
    .eq('label', expected.label)
    .eq('is_active', expected.is_active);
  return expected.description === null
    ? next.is('description', null)
    : next.eq('description', expected.description);
}
async function attire(
  db: DB,
  wedding: string,
  event: string | undefined,
  value: unknown,
) {
  const next = dress.nullable().parse(value);
  const ids = photoIds(next);
  if (!(await verifyMedia(db, wedding, 'dress_code', ids)))
    throw Error('Invalid photos');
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
async function removeMeal(
  db: DB,
  wedding_id: string,
  occasion_id: string,
  change: Change,
) {
  let del = db
    .from('occasion_meal_options')
    .delete()
    .eq('wedding_id', wedding_id)
    .eq('occasion_id', occasion_id)
    .eq('id', z.uuid().parse(change.option));
  if (change.expected) {
    del = matchExpectedMeal(del, mealSnapshot.parse(change.expected));
  }
  const { data, error } = await del.select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new StaleWriteError();
}

async function updateMeal(
  db: DB,
  wedding_id: string,
  occasion_id: string,
  change: Change,
) {
  let upd = db
    .from('occasion_meal_options')
    .update(meal.parse(change.value))
    .eq('wedding_id', wedding_id)
    .eq('occasion_id', occasion_id)
    .eq('id', z.uuid().parse(change.option));
  if (change.expected) {
    upd = matchExpectedMeal(upd, mealSnapshot.parse(change.expected));
  }
  const { data, error } = await upd.select('id').maybeSingle();
  if (error) throw error;
  if (!data) throw new StaleWriteError();
}

async function createMeal(
  db: DB,
  wedding_id: string,
  occasion_id: string,
  change: Change,
) {
  const query = () => db.from('occasion_meal_options');
  const { data } = await query()
    .select('sort_order')
    .eq('wedding_id', wedding_id)
    .eq('occasion_id', occasion_id)
    .order('sort_order', { ascending: false })
    .limit(1)
    .throwOnError();
  const id = change.clientId ? z.uuid().parse(change.clientId) : undefined;
  await query()
    .insert({
      ...(id ? { id } : {}),
      ...meal.parse(change.value),
      wedding_id,
      occasion_id,
      sort_order: nextOrder(data),
    })
    .select('id')
    .single()
    .throwOnError();
}

function saveMeal(
  db: DB,
  wedding_id: string,
  occasion_id: string,
  change: Change,
) {
  if (change.kind === 'removeMeal') {
    return removeMeal(db, wedding_id, occasion_id, change);
  }
  return change.option
    ? updateMeal(db, wedding_id, occasion_id, change)
    : createMeal(db, wedding_id, occasion_id, change);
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
  const existing = event
    ? (
        await occasions()
          .select('id,start_at')
          .eq('wedding_id', id)
          .eq('id', event)
          .single()
          .throwOnError()
      ).data
    : null;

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
          p_occasion_id: z.uuid().parse(event),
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
    pin: () => {
      if (event && (!existing || !isFutureStart(existing.start_at, Date.now())))
        throw Error('Event already started');
      return db
        .rpc('pin_countdown_occasion', {
          p_wedding_id: id,
          p_occasion_id: event ?? null,
        })
        .throwOnError();
    },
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
const DB_ERROR_MESSAGES: Record<string, string> = {
  '23503': 'Move or delete scoped FAQs in FAQs before deleting this event.',
  '23505':
    'This meal option was already saved. Refresh to see the latest list.',
};

function formatSaveError(error: unknown): string {
  if (error instanceof z.ZodError) {
    const issue = error.issues[0];
    return [issue.path.join(' '), issue.message].join(' ');
  }
  if (error instanceof StaleWriteError) {
    return 'This meal option changed elsewhere. Refresh and try again.';
  }
  const pg = error as { code?: string; message?: string };
  if (pg.code && pg.code in DB_ERROR_MESSAGES) {
    return DB_ERROR_MESSAGES[pg.code];
  }
  if (pg.message === 'Event already started') {
    return 'Only upcoming events can be pinned to the countdown.';
  }
  return 'Could not save. Refresh and try again.';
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
    return { error: formatSaveError(error) };
  }
}
