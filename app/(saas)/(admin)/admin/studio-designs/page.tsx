import { requireSaasAdminPage } from '@/lib/admin/auth';
import type { AdminStudioDesignItem } from '@/lib/admin/studio-designs';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { StudioDesignsManager } from './studio-designs-manager';

export default async function AdminStudioDesignsPage() {
  await requireSaasAdminPage();
  const supabase = await createSupabaseServerClient();

  const { data: designs } = await supabase
    .from('designs')
    .select(
      'id, name, studio_price_idr, studio_published, remix_count, current_version_id, updated_at',
    )
    .eq('kind', 'studio')
    .is('wedding_id', null)
    .order('updated_at', { ascending: false })
    .throwOnError();

  const versionIds = designs
    .map((design) => design.current_version_id)
    .filter((id): id is string => Boolean(id));

  const versionNumberById = new Map<string, number>();
  if (versionIds.length > 0) {
    const { data: versions } = await supabase
      .from('design_versions')
      .select('id, version_number')
      .in('id', versionIds)
      .throwOnError();
    for (const version of versions) {
      versionNumberById.set(version.id, version.version_number);
    }
  }

  const items: AdminStudioDesignItem[] = designs.map((design) => ({
    id: design.id,
    name: design.name,
    studio_price_idr: design.studio_price_idr,
    studio_published: design.studio_published,
    remix_count: design.remix_count,
    current_version_id: design.current_version_id,
    active_version_number: design.current_version_id
      ? (versionNumberById.get(design.current_version_id) ?? null)
      : null,
    updated_at: design.updated_at,
  }));

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold">Studio Designs</h1>
        <p className="text-muted-foreground text-sm">
          Create, price in integer IDR, publish, and author official Studio
          Designs in the shared AI Design Canvas at 0 AI Credits.
        </p>
      </header>
      <StudioDesignsManager designs={items} />
    </div>
  );
}
