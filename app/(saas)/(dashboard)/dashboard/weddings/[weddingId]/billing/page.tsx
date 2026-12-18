import { Button } from '@/components/ui/button';
import { Placeholder } from '../placeholder';
import { getWedding } from '@/lib/auth/session';
export default async function Billing({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/billing'>) {
  const { role } = await getWedding((await params).weddingId);
  return (
    <Placeholder
      title="Billing & Features"
      description="Review paid Features, Exclusive upgrades, and AI Credit orders.">
      <div className="mt-4 flex flex-wrap gap-3">
        <Button disabled>Enable paid features</Button>
        <Button disabled>Submit payment</Button>
        {role === 'editor' && <strong>Owner only</strong>}
      </div>
    </Placeholder>
  );
}
