import { getWedding } from '@/lib/auth/session';
import { resolveBillingTab } from '@/lib/billing/transaction-history';
import { loadWeddingBillingData } from '@/lib/billing/wedding-data';
import { BillingWorkspace } from './billing-workspace';

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function BillingPage({
  params,
  searchParams,
}: PageProps<'/dashboard/weddings/[weddingId]/billing'>) {
  const [{ weddingId }, resolvedSearch] = await Promise.all([
    params,
    searchParams,
  ]);
  const { wedding, role } = await getWedding(weddingId);
  const data = await loadWeddingBillingData(wedding, role);

  const tabParam = firstParam(resolvedSearch.tab);
  const orderParam = firstParam(resolvedSearch.order)?.trim() || null;
  const initialTab = resolveBillingTab(tabParam, orderParam ?? undefined);

  return (
    <BillingWorkspace
      weddingId={wedding.id}
      weddingStatus={wedding.status}
      isPaid={wedding.is_paid}
      isOwner={role === 'owner'}
      locale={wedding.locale}
      baseLabel={data.baseLabel}
      basePriceIdr={data.basePriceIdr}
      paidFeatures={data.paidFeatures}
      checkout={data.checkout}
      hasPendingOrder={data.hasPendingOrder}
      orders={data.orders}
      paymentHistories={data.paymentHistories}
      initialTab={initialTab}
      selectedOrderId={orderParam}
    />
  );
}
