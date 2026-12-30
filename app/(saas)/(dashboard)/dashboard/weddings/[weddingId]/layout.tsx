import { StorageProvider } from '@/components/media-upload';
import { SaasShell } from '@/components/saas-shell';
import { SIDEBAR_COLLAPSED_COOKIE } from '@/components/saas-shell-constants';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  getMemberships,
  getProfile,
  getWedding,
  requireUser,
} from '@/lib/auth/session';
import { loadWeddingBanner } from '@/lib/billing/wedding-data';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { ExternalLink } from 'lucide-react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import {
  Breadcrumb,
  Navigation,
  WeddingStatusBadge,
  WeddingSwitcher,
} from './navigation';
import { SidebarResources } from './sidebar-resources';
import { storage } from './storage';

// Resolve tenant access before showing the shell. Each page streams its own data.
export const instant = false;

function HeaderInvitationAction({
  weddingId,
  slug,
  published,
}: {
  weddingId: string;
  slug: string;
  published: boolean;
}) {
  if (published) {
    const livePath = '/wedding/' + slug;
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-8 max-w-40 gap-1.5 px-3 text-xs sm:max-w-64"
        render={
          <a target="_blank" rel="noopener" href={livePath} title={livePath} />
        }>
        <span className="min-w-0 truncate">{livePath}</span>
        <ExternalLink
          className="size-3.5 shrink-0"
          data-icon="inline-end"
          aria-hidden="true"
        />
      </Button>
    );
  }
  return (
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
      <span>Preview Draft</span>
      <ExternalLink
        className="size-3.5 shrink-0"
        data-icon="inline-end"
        aria-hidden="true"
      />
    </Button>
  );
}

export default async function WeddingLayout({
  children,
  params,
}: LayoutProps<'/dashboard/weddings/[weddingId]'>) {
  const { weddingId } = await params;
  const [{ wedding }, members, user, profile, cookieStore] = await Promise.all([
    getWedding(weddingId),
    getMemberships(),
    requireUser(),
    getProfile(),
    cookies(),
  ]);
  const initialCollapsed =
    cookieStore.get(SIDEBAR_COLLAPSED_COOKIE)?.value === '1';
  const base = '/dashboard/weddings/' + weddingId;
  const db = await createSupabaseServerClient();
  const [usage, banner, { data: featureStates }] = await Promise.all([
    storage(weddingId),
    loadWeddingBanner(wedding),
    db
      .from('wedding_features')
      .select('feature_key,enabled,billing_status,is_paid_feature')
      .eq('wedding_id', weddingId)
      .throwOnError(),
  ]);
  return (
    <SaasShell
      collapsible
      initialCollapsed={initialCollapsed}
      mobileMenuLabel="Menu"
      mobileSheetTitle="Navigation"
      sidebarHeader={
        <div className="flex items-center px-1">
          <Link
            href={base}
            className="font-heading text-foreground text-lg tracking-tight">
            ThyWedding
          </Link>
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
      sidebarFooterTop={
        <SidebarResources
          credits={{
            starter: wedding.starter_credits_remaining,
            wallet: profile.wallet_credits_balance,
          }}
          storage={{ mb: usage.mb, label: usage.label }}
          mediaHref={base + '/media'}
        />
      }
      headerLeft={<Breadcrumb base={base} slug={wedding.slug} />}
      headerRight={
        <>
          <WeddingStatusBadge
            status={wedding.status}
            banner={banner}
            billingHref={base + '/billing'}
          />
          <HeaderInvitationAction
            weddingId={weddingId}
            slug={wedding.slug}
            published={wedding.status === 'published'}
          />
        </>
      }>
      <StorageProvider images={usage.images} full={usage.mb >= 50}>
        {children}
      </StorageProvider>
    </SaasShell>
  );
}
