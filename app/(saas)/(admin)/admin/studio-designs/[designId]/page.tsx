import { Studio } from '@/components/canvas/studio';
import { requireSaasAdminPage } from '@/lib/admin/auth';
import { loadStudio } from '@/lib/designs/studio';

export const instant = false;

export default async function AdminStudioDesignEditorPage({
  params,
}: PageProps<'/admin/studio-designs/[designId]'>) {
  await requireSaasAdminPage();
  const { designId } = await params;
  const studio = await loadStudio(null, designId);

  return (
    <div className="-m-5 flex h-dvh flex-col overflow-hidden md:-m-8">
      <Studio studio={studio} key={designId} />
    </div>
  );
}
