import { io } from 'next/cache';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function WeddingOverviewPage({
  params,
}: PageProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  await io();
  const client = await createSupabaseServerClient();
  const { data } = await client
    .from('weddings')
    .select('slug,starter_credits_remaining')
    .eq('id', weddingId)
    .maybeSingle();
  if (!data) notFound();
  return (
    <section className="space-y-4 p-8">
      <h1 className="font-heading text-3xl">{data.slug}</h1>
      <p>{data.starter_credits_remaining} starter AI credits</p>
      <Link className="underline" href="/dashboard/new">
        + New Wedding
      </Link>
    </section>
  );
}
