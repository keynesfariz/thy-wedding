import { storage } from './storage';
import { Navigation, Breadcrumb } from './navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import Link from 'next/link';
import { getWedding, getMemberships, requireUser } from '@/lib/auth/session';
import { signOut } from '@/lib/auth/actions';

// Resolve tenant access before showing the shell. Each page streams its own data.
export const instant = false;

export default async function WeddingLayout({
  children,
  params,
}: LayoutProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const [{ wedding }, members, user] = await Promise.all([
    getWedding(weddingId),
    getMemberships(),
    requireUser(),
  ]);
  const base = '/dashboard/weddings/' + weddingId;
  const usage = await storage(weddingId);
  return (
    <div className="
      min-h-svh
      md:flex
    ">
      <aside className="
        bg-sidebar p-5
        md:w-72
      ">
        <p className="font-heading text-xl">ThyWedding</p>
        <details className="my-4 rounded-xl border bg-background p-3">
          <summary
            role="button"
            aria-label="Wedding Switcher"
            className="cursor-pointer truncate">
            {wedding.slug} ▾
          </summary>
          <div className="mt-3 grid gap-3 text-sm">
            {members.map((m) => (
              <Link
                key={m.id}
                className="
                  flex justify-between gap-1
                  hover:underline
                "
                href={'/dashboard/weddings/' + m.wedding_id}>
                <span className="truncate">{m.weddings.slug}</span>
                <span className="rounded-sm bg-muted px-2 capitalize">
                  {m.role}
                </span>
              </Link>
            ))}
            <Link href="/dashboard/new">+ New Wedding</Link>
            <Link href="/dashboard/account">Account &amp; AI Wallet</Link>
            {user.app_metadata.is_saas_admin === true && (
              <Link href="/admin">SaaS Admin</Link>
            )}
          </div>
        </details>
        <Navigation base={base} />
        <div className="mt-10 border-t pt-5 text-sm">
          Storage
          <p className={usage.mb >= 40 ? 'text-amber-600' : ''}>
            {usage.label}
          </p>
          <meter
            className="w-full"
            aria-label="Storage in MB"
            min={0}
            max={50}
            high={40}
            optimum={0}
            value={usage.mb}
          />
        </div>
        <form action={signOut}>
          <button className="p-3 text-sm underline">Sign out</button>
        </form>
      </aside>
      <main className="
        min-w-0 flex-1 p-5
        md:p-8
      ">
        <header className="
          mb-5 flex flex-wrap items-center gap-4 border-b pb-4 text-sm
        ">
          <Breadcrumb base={base} slug={wedding.slug} />
          <span className="rounded-full bg-muted px-3 py-1 capitalize">
            {wedding.status === 'published' ? 'Live' : wedding.status}
          </span>
          <a
            className="rounded-lg border px-4 py-2"
            target="_blank"
            rel="noopener"
            href={'/preview/canvas?weddingId=' + weddingId + '&mode=full'}>
            Preview
          </a>
        </header>
        <PaymentBanner wedding={wedding} base={base} />
        {children}
      </main>
    </div>
  );
}

async function PaymentBanner({
  wedding,
  base,
}: {
  wedding: Awaited<ReturnType<typeof getWedding>>['wedding'];
  base: string;
}) {
  const banner = await paymentMessage(wedding);
  return (
    banner && (
      <p className="mb-6 rounded-lg bg-muted p-4 text-sm">
        {banner} ·{' '}
        <Link href={base + '/billing'} className="underline">
          Billing &amp; Features
        </Link>
      </p>
    )
  );
}

async function paymentMessage(wedding: Awaited<ReturnType<typeof getWedding>>['wedding']) {
  const client = await createSupabaseServerClient();
  const { data: orders } = await client
    .from('billing_orders')
    .select('id')
    .eq('wedding_id', wedding.id)
    .eq('status', 'pending_verification')
    .limit(1)
    .throwOnError();
  return orders.length
    ? 'Payment awaiting verification'
    : !wedding.is_paid && wedding.status === 'draft'
      ? 'Draft · Payment required before publishing'
      : null;
}
