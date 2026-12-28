import { SaasShell } from '@/components/saas-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { requireSaasAdminPage } from '@/lib/admin/auth';
import { ArrowLeftIcon, Lock } from 'lucide-react';
import Link from 'next/link';
import { AdminBreadcrumb, AdminNavigation } from './navigation';

export const instant = false;

const AdminBadge = () => (
  <Badge variant="secondary" className="text-xs">
    <Lock className="text-primary" />
    <span>Admin</span>
  </Badge>
);

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireSaasAdminPage();

  return (
    <SaasShell
      mobileMenuLabel="Admin Menu"
      mobileSheetTitle="SaaS Admin"
      sidebarHeader={
        <div className="mb-3 flex items-center justify-between gap-2 px-1">
          <Link
            href="/admin"
            className="font-heading text-foreground text-lg tracking-tight">
            ThyWedding
          </Link>
          <AdminBadge />
        </div>
      }
      sidebarNav={<AdminNavigation />}
      sidebarFooterTop={
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:bg-muted/60 hover:text-foreground h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium"
          render={<Link href="/dashboard" />}>
          <ArrowLeftIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>Back to Dashboard</span>
        </Button>
      }
      headerLeft={<AdminBreadcrumb />}
      headerRight={<AdminBadge />}>
      {children}
    </SaasShell>
  );
}
