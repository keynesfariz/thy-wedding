import { StorageProvider } from '@/components/media-upload';
import { SaasShell } from '@/components/saas-shell';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { Progress, ProgressLabel } from '@/components/ui/progress';
import { getMemberships, getWedding, requireUser } from '@/lib/auth/session';
import { loadWeddingBanner } from '@/lib/billing/wedding-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { cva } from 'class-variance-authority';
import { ExternalLink, Images } from 'lucide-react';
import Link from 'next/link';
import {
  Breadcrumb,
  Navigation,
  WeddingStatusBadge,
  WeddingSwitcher,
} from './navigation';
import { storage } from './storage';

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
  const db = await createSupabaseServerClient();
  const [usage, banner, { data: featureStates }] = await Promise.all([
    storage(weddingId),
    loadWeddingBanner(wedding),
    db
      .from('wedding_features')
      .select('feature_key,enabled,billing_status,is_paid_feature')
      .eq('wedding_id', weddingId)
      .eq('is_paid_feature', true)
      .throwOnError(),
  ]);
  return (
    <SaasShell
      sidebarHeader={
        <div className="flex items-center justify-between px-1">
          <Link
            href={base}
            className="font-heading text-foreground text-lg tracking-tight">
            ThyWedding
          </Link>
          <WeddingStatusBadge
            status={wedding.status}
            banner={null}
            billingHref={''}
          />
        </div>
      }
      sidebarTop={
        <WeddingSwitcher slug={wedding.slug}>
          <nav
            aria-label="Wedding choices"
            className="grid max-h-72 overflow-auto">
            {members.map((m) => (
              <DropdownMenuItem
                key={m.id}
                className="justify-between py-2 text-sm font-medium tracking-normal normal-case"
                render={<Link href={'/dashboard/weddings/' + m.wedding_id} />}>
                <span className="truncate">{m.weddings.slug}</span>
                <Badge variant="secondary" className="text-xs">
                  {m.role}
                </Badge>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="py-2 text-sm font-medium tracking-normal normal-case"
              render={<Link href="/dashboard/new" />}>
              + New Wedding
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-muted-foreground py-2 text-sm font-medium tracking-normal normal-case"
              render={<Link href="/dashboard/account" />}>
              Account &amp; AI Wallet
            </DropdownMenuItem>
            {user.app_metadata.is_saas_admin === true && (
              <DropdownMenuItem
                className="text-muted-foreground py-2 text-sm font-medium tracking-normal normal-case"
                render={<Link href="/admin" />}>
                SaaS Admin
              </DropdownMenuItem>
            )}
          </nav>
        </WeddingSwitcher>
      }
      sidebarNav={<Navigation base={base} features={featureStates} />}
      sidebarFooterTop={<StorageMeter usage={usage} base={base} />}
      headerLeft={<Breadcrumb base={base} slug={wedding.slug} />}
      headerRight={
        <>
          <WeddingStatusBadge
            status={wedding.status}
            banner={banner}
            billingHref={base + '/billing'}
          />
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 px-3 text-xs"
            render={
              <a
                target="_blank"
                rel="noopener"
                href={'/preview/canvas?weddingId=' + weddingId + '&mode=full'}
              />
            }>
            <span>Preview</span>
            <ExternalLink className="size-3.5" aria-hidden="true" />
          </Button>
        </>
      }>
      <StorageProvider images={usage.images} full={usage.mb >= 50}>
        {children}
      </StorageProvider>
    </SaasShell>
  );
}

const storageBadge = cva('tabular-nums text-xs', {
  variants: {
    warning: {
      true: 'bg-destructive/15 text-destructive',
      false: 'text-muted-foreground',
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
    <div className="space-y-1.5 px-1">
      <Progress
        aria-label="Storage in MB"
        max={50}
        value={Math.min(50, usage.mb)}>
        <div className="flex items-center justify-between gap-2 pb-1">
          <ProgressLabel className="text-muted-foreground text-xs font-medium tracking-wider uppercase">
            Storage
          </ProgressLabel>
          <Badge variant="secondary" className={storageBadge({ warning })}>
            {usage.label}
          </Badge>
        </div>
      </Progress>
      <Button
        variant="ghost"
        size="sm"
        className="text-muted-foreground hover:bg-muted/60 hover:text-foreground mt-1 h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium"
        render={<Link href={base + '/media'} />}>
        <Images className="size-4 shrink-0" aria-hidden="true" />
        <span>{warning ? 'Clean up media' : 'Manage media'}</span>
      </Button>
      {usage.mb >= 50 && (
        <Alert className="mt-2 py-2">
          <AlertDescription className="text-xs">
            <p className="font-medium">
              Storage full. Delete files to upload more.
            </p>
            {Object.entries(usage.categories).map(([name, size]) => (
              <p key={name} className="text-muted-foreground tabular-nums">
                {name.replaceAll('_', ' ')} · {(size / 1048576).toFixed(1)} MB
              </p>
            ))}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
