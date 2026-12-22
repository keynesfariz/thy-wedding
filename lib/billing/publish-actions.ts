'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getMemberships, requireUser } from '@/lib/auth/session';
import {
  cacheTags,
  invalidateImmediate,
  invalidateSWR,
  type CacheTag,
} from '@/lib/cache/tags';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { evaluatePublishReadiness } from './publish-readiness';
import {
  loadPublishedDesignMeta,
  loadPublishedDesignReadiness,
  type PublishedDesignMeta,
} from './wedding-data';

const weddingIdSchema = z.object({ weddingId: z.uuid() });
const transitionSchema = z.object({
  weddingId: z.uuid(),
  status: z.enum(['unpublished', 'archived']),
});

async function isWeddingOwner(weddingId: string): Promise<boolean> {
  await requireUser();
  return (await getMemberships()).some(
    (m) => m.wedding_id === weddingId && m.role === 'owner',
  );
}

function invalidatePublicationTags(
  weddingId: string,
  slug: string,
  versionId: string | null,
  design: PublishedDesignMeta | null,
): void {
  const tags: CacheTag[] = [
    cacheTags.wedding(weddingId),
    cacheTags.weddingSlug(slug),
  ];
  if (versionId) tags.push(cacheTags.designVersion(versionId));
  if (design) tags.push(cacheTags.galleryDesign(design.id));
  if (design?.parentDesignId) {
    tags.push(cacheTags.galleryDesign(design.parentDesignId));
  }

  const affectsGalleryList = Boolean(
    design &&
    (design.tier === 'open' ||
      design.showcaseInGallery ||
      design.parentDesignId),
  );
  invalidateImmediate(tags);
  if (affectsGalleryList) invalidateSWR(cacheTags.gallery());
}

export async function publishWeddingLiveAction(input: {
  weddingId: string;
}): Promise<{ error?: string }> {
  const parsed = weddingIdSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid wedding ID.' };
  if (!(await isWeddingOwner(parsed.data.weddingId))) {
    return { error: 'Owner only' };
  }

  const db = await createSupabaseServerClient();
  const { data: wedding } = await db
    .from('weddings')
    .select('id,slug,is_paid,status,published_design_version_id')
    .eq('id', parsed.data.weddingId)
    .maybeSingle();
  if (!wedding) return { error: 'Wedding not found.' };

  const { design, publishedDesign } = await loadPublishedDesignReadiness(
    db,
    wedding.published_design_version_id,
  );

  const readiness = evaluatePublishReadiness({
    isPaid: wedding.is_paid,
    publishedDesignVersionId: wedding.published_design_version_id,
    publishedDesign,
  });
  if (!readiness.canPublish) {
    return { error: readiness.blockers[0].label };
  }

  const { error } = await db
    .from('weddings')
    .update({ status: 'published' })
    .eq('id', wedding.id)
    .select('id')
    .single();
  if (error) {
    return {
      error: error.message || 'Could not publish this wedding.',
    };
  }

  invalidatePublicationTags(
    wedding.id,
    wedding.slug,
    wedding.published_design_version_id,
    design,
  );
  revalidatePath(`/dashboard/weddings/${wedding.id}`, 'layout');
  return {};
}

export async function transitionWeddingStatusAction(input: {
  weddingId: string;
  status: 'unpublished' | 'archived';
}): Promise<{ error?: string }> {
  const parsed = transitionSchema.safeParse(input);
  if (!parsed.success) return { error: 'Invalid publication status.' };
  if (!(await isWeddingOwner(parsed.data.weddingId))) {
    return { error: 'Owner only' };
  }

  const db = await createSupabaseServerClient();
  const { data: wedding } = await db
    .from('weddings')
    .select('id,slug,published_design_version_id')
    .eq('id', parsed.data.weddingId)
    .maybeSingle();
  if (!wedding) return { error: 'Wedding not found.' };

  const design = await loadPublishedDesignMeta(
    db,
    wedding.published_design_version_id,
  );
  const { error } = await db
    .from('weddings')
    .update({ status: parsed.data.status })
    .eq('id', wedding.id)
    .select('id')
    .single();
  if (error) {
    return { error: 'Could not update wedding status. Please try again.' };
  }

  invalidatePublicationTags(
    wedding.id,
    wedding.slug,
    wedding.published_design_version_id,
    design,
  );
  revalidatePath(`/dashboard/weddings/${wedding.id}`, 'layout');
  return {};
}
