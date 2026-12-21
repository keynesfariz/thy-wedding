import { requireSaasAdminPage } from '@/lib/admin/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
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
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-heading text-2xl font-semibold">Pricing Catalog</h1>
        <p className="text-muted-foreground text-sm">
          Manage active integer-IDR prices, descriptions, AI Credit pack grants,
          and availability flags.
        </p>
      </header>
      <PricingCatalogManager items={data} />
    </div>
  );
}
