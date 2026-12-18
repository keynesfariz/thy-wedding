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
        <button disabled>Enable paid features</button>
        <button disabled>Submit payment</button>
        {role === 'editor' && <strong>Owner only</strong>}
      </div>
    </Placeholder>
  );
}
