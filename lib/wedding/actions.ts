'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { allowSlugCheck, validSlug } from './slug';
import { buildAutomaticSlug } from './suggest-slug';

const INVALID_SLUG_MESSAGE =
  'Use 3–80 lowercase letters or numbers separated by single hyphens.';

const UNAVAILABLE_DESIGN_MESSAGE =
  'This starting design is no longer available in the Shared Gallery. Choose another starting design to continue.';

const designIdSchema = z.guid();

type CreateWeddingError = {
  message: string;
  field?: 'slug' | 'design';
  unavailableDesignId?: string;
};

export async function checkSlug(slug: string) {
  const user = await requireUser();
  if (!(await allowSlugCheck(user.id)))
    return {
      available: false,
      message: 'Too many checks. Try again in a minute.',
    };
  if (!validSlug(slug))
    return {
      available: false,
      message: INVALID_SLUG_MESSAGE,
    };
  return availability(slug);
}

async function availability(slug: string) {
  const { count, error } = await createSupabaseAdminClient()
    .from('weddings')
    .select('id', { count: 'exact', head: true })
    .eq('slug', slug);
  if (error || count === null)
    return {
      available: false,
      message: 'Unable to check availability. Please retry.',
    };
  return {
    available: count === 0,
    message: count === 0 ? 'Available' : 'Already taken',
  };
}

function weddingDetails(form: FormData, displayName: string) {
  const read = (key: string) => String(form.get(key) ?? '').trim();
  const design = read('design');
  const partners = [1, 2].map((n) => {
    const full_name = read('name' + n);
    return {
      full_name,
      nickname: read('nickname' + n) || full_name.split(/\s+/)[0] || '',
      role_label: read('role' + n) || (n === 1 ? 'Bride' : 'Groom'),
    };
  });
  const slugMode = read('slugMode');
  const rawSlug = read('slug');
  const customMode = slugMode === 'custom' || (!slugMode && Boolean(rawSlug));
  const names = partners.map((p) => p.nickname).filter(Boolean);
  return {
    design,
    partners,
    customMode,
    custom: customMode ? rawSlug : '',
    params: {
      p_display_name:
        read('display') ||
        (displayName.trim()
          ? ''
          : Array.from(names.join(' & ')).slice(0, 80).join('')),
      p_locale: read('locale'),
      p_partners: partners,
      p_title: read('title'),
      p_start_at: read('start'),
      p_default_timezone: read('zone'),
      p_venue_name: read('venue'),
      p_feature_keys: form.getAll('features').map(String),
      p_source_design_id: ['blank', 'ai'].includes(design) ? undefined : design,
    },
  };
}

async function provisionWedding({
  customMode,
  custom,
  partners,
  params,
}: ReturnType<typeof weddingDetails>) {
  const client = await createSupabaseServerClient();
  const create = (p_slug: string) =>
    client.rpc('create_wedding', { ...params, p_slug }).single();

  if (customMode) return create(custom);

  const base = buildAutomaticSlug(partners);
  const initial = await create(base);
  if (initial.error?.code !== '23505') return initial;

  const prefix = base.slice(0, 70).replace(/-+$/, '');
  for (let attempt = 0; attempt < 3; attempt++) {
    const retry = await create(`${prefix}-${crypto.randomUUID().slice(0, 8)}`);
    if (retry.error?.code !== '23505') return retry;
  }
  return initial;
}

async function verifyStartingDesign(
  design: string,
): Promise<CreateWeddingError | null> {
  if (!design || design === 'blank' || design === 'ai') return null;
  if (!designIdSchema.safeParse(design).success) {
    return {
      field: 'design',
      unavailableDesignId: design,
      message: UNAVAILABLE_DESIGN_MESSAGE,
    };
  }
  const { data, error } = await createSupabaseAdminClient()
    .from('public_gallery_designs')
    .select('design_id')
    .eq('design_id', design)
    .or('kind.eq.studio,tier.eq.open')
    .maybeSingle();
  if (error) {
    return {
      field: 'design',
      message:
        'Unable to verify this starting design right now. Please try again.',
    };
  }
  if (!data) {
    return {
      field: 'design',
      unavailableDesignId: design,
      message: UNAVAILABLE_DESIGN_MESSAGE,
    };
  }
  return null;
}

export async function createWedding(
  form: FormData,
): Promise<CreateWeddingError> {
  const profile = await getProfile();
  const details = weddingDetails(form, profile.display_name);
  if (details.customMode && !validSlug(details.custom)) {
    return { field: 'slug', message: INVALID_SLUG_MESSAGE };
  }
  const designError = await verifyStartingDesign(details.design);
  if (designError) return designError;
  const { data, error } = await provisionWedding(details);
  if (error) return creationError(error.code, details.customMode);
  const path = '/dashboard/weddings/' + data.wedding_id;
  redirect(
    details.design === 'ai' ? path + '/designs/' + data.design_id : path,
  );
}

function creationError(code: string, customMode: boolean): CreateWeddingError {
  if (code === '23505') {
    return {
      field: customMode ? 'slug' : undefined,
      message: customMode
        ? 'This URL is taken. Choose another or reset to the suggested URL.'
        : 'Unable to assign a unique URL right now. Please try again.',
    };
  }
  return {
    message: 'Unable to create wedding. Check your details and try again.',
  };
}
