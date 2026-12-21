import { getWedding } from '@/lib/auth/session';
import { loadWeddingBillingData } from '@/lib/billing/wedding-data';
import { BillingWorkspace } from './billing-workspace';

export default async function BillingPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]/billing'>) {
  const { weddingId } = await params;
  const { wedding, role } = await getWedding(weddingId);
  const data = await loadWeddingBillingData(wedding, role);

  return (
    <BillingWorkspace
      weddingId={wedding.id}
      weddingStatus={wedding.status}
      isPaid={wedding.is_paid}
      isOwner={role === 'owner'}
      baseLabel={data.baseLabel}
      basePriceIdr={data.basePriceIdr}
      paidFeatures={data.paidFeatures}
      checkout={data.checkout}
      hasPendingOrder={data.hasPendingOrder}
      orders={data.orders}
      paymentHistories={data.paymentHistories}
    />
  );
}
