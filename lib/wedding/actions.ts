'use server';
import { redirect } from 'next/navigation';
import { getProfile, requireUser } from '@/lib/auth/session';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { allowSlugCheck } from './slug';

function validSlug(slug: string) {
  return (
    typeof slug === 'string' &&
    slug.length >= 3 &&
    slug.length <= 80 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  );
}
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
      message:
        'Use 3–80 lowercase letters or numbers separated by single hyphens.',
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

function automaticSlug(names: string[]) {
  const slug = names
    .join('-and-')
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 70)
    .replace(/^-|-$/g, '');
  return validSlug(slug) && slug !== 'and'
    ? slug
    : 'wedding-' + crypto.randomUUID().slice(0, 8);
}

function weddingDetails(form: FormData, displayName: string) {
  const read = (key: string) => String(form.get(key) ?? '').trim();
  const design = read('design');
  const partners = [1, 2].map((n) => {
    const full_name = read('name' + n);
    return {
      full_name,
      nickname: read('nickname' + n) || full_name.split(/\s+/)[0],
      role_label: read('role' + n) || (n === 1 ? 'Bride' : 'Groom'),
    };
  });
  const names = partners.map((p) => p.nickname);
  return {
    design,
    names,
    custom: read('slug'),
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
  custom,
  names,
  params,
}: ReturnType<typeof weddingDetails>) {
  const client = await createSupabaseServerClient();
  const create = (p_slug: string) =>
    client.rpc('create_wedding', { ...params, p_slug }).single();

  if (custom) return create(custom);
  const slug = automaticSlug(names);
  const result = await create(slug);
  if (result.error?.code !== '23505') return result;
  return create(slug + '-' + crypto.randomUUID().slice(0, 8));
}

export async function createWedding(form: FormData) {
  const profile = await getProfile();
  const details = weddingDetails(form, profile.display_name);
  const { data, error } = await provisionWedding(details);
  if (error) return creationError(error.code);
  const path = '/dashboard/weddings/' + data.wedding_id;
  redirect(
    details.design === 'ai' ? path + '/designs/' + data.design_id : path,
  );
}

function creationError(code: string) {
  return code === '23505'
    ? 'This URL is taken. Go back and choose another.'
    : 'Unable to create wedding. Check your details and try again.';
}
