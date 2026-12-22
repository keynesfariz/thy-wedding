import { requireSaasAdminPage } from '@/lib/admin/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/saas-page-header';
import { PricingCatalogManager } from './pricing-manager';

export default async function AdminPricingPage() {
  await requireSaasAdminPage();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from('pricing_catalog')
    .select(
      'id, code, item_type, label, description, price_idr, credits_granted, is_active, updated_at',
    )
    .order('item_type', { ascending: true })
    .order('code', { ascending: true })
    .throwOnError();

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Pricing Catalog"
        description="Manage active integer-IDR prices, descriptions, AI Credit pack grants, and availability flags."
      />
      <PricingCatalogManager items={data} />
    </div>
  );
}
