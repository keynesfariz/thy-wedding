import { cva } from 'class-variance-authority';
import { StorageProvider } from '@/components/media-upload';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { storage } from './storage';
import { Navigation, Breadcrumb, WeddingSwitcher } from './navigation';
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
    <div className="min-h-svh md:flex">
      <aside className="bg-sidebar p-5 md:w-72">
        <p className="font-heading text-xl">ThyWedding</p>
        <WeddingSwitcher slug={wedding.slug}>
          <nav
            aria-label="Wedding choices"
            className="mt-3 grid max-h-80 gap-3 overflow-auto text-sm">
            {members.map((m) => (
              <Link
                key={m.id}
                className="flex justify-between gap-1 hover:underline"
                href={'/dashboard/weddings/' + m.wedding_id}>
                <span className="truncate">{m.weddings.slug}</span>
                <Badge variant="secondary">{m.role}</Badge>
              </Link>
            ))}
            <Link href="/dashboard/new">+ New Wedding</Link>
            <Link href="/dashboard/account">Account &amp; AI Wallet</Link>
            {user.app_metadata.is_saas_admin === true && (
              <Link href="/admin">SaaS Admin</Link>
            )}
          </nav>
        </WeddingSwitcher>
        <Navigation base={base} />
        <Separator className="my-5" />
        <StorageMeter usage={usage} base={base} />
        <form action={signOut}>
          <Button type="submit" variant="link" className="mt-3">
            Sign out
          </Button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">
        <header className="mb-5 flex flex-wrap items-center gap-4 border-b pb-4 text-sm">
          <Breadcrumb base={base} slug={wedding.slug} />
          <Badge variant="secondary">
            {wedding.status === 'published' ? 'Live' : wedding.status}
          </Badge>
          <Button
            variant="outline"
            render={
              <a
                target="_blank"
                rel="noopener"
                href={'/preview/canvas?weddingId=' + weddingId + '&mode=full'}
              />
            }>
            Preview
          </Button>
        </header>
        <PaymentBanner wedding={wedding} base={base} />
        <StorageProvider images={usage.images} full={usage.mb >= 50}>
          {children}
        </StorageProvider>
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
      <Alert className="mb-6">
        <AlertDescription>
          <p>
            {banner} ·{' '}
            <Link href={base + '/billing'} className="underline">
              Billing &amp; Features
            </Link>
          </p>
        </AlertDescription>
      </Alert>
    )
  );
}

async function paymentMessage(
  wedding: Awaited<ReturnType<typeof getWedding>>['wedding'],
) {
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

const storageBadge = cva('tabular-nums', {
  variants: {
    warning: {
      true: 'bg-amber-100 text-amber-950',
      false: 'text-secondary-foreground',
    },
  },
});
function StorageMeter({
  usage,
  base,
}: {
  usage: Awaited<ReturnType<typeof storage>>;
  base: string;
}) {
  const warning = usage.mb >= 40;
  return (
    <>
      <Progress
        aria-label="Storage in MB"
        max={50}
        value={Math.min(50, usage.mb)}>
        <ProgressLabel>Storage</ProgressLabel>
        <Badge variant="secondary" className={storageBadge({ warning })}>
          {usage.label}
        </Badge>
      </Progress>
      <Link className="text-sm underline" href={base + '/media'}>
        {warning ? 'Clean up media' : 'Manage media'}
      </Link>
      {usage.mb >= 50 && (
        <Alert>
          <AlertDescription>
            <p>Storage full. Delete files to upload more.</p>
            {Object.entries(usage.categories).map(([name, size]) => (
              <p key={name}>
                {name.replaceAll('_', ' ')} · {(size / 1048576).toFixed(1)} MB
              </p>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </>
  );
}
