import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { requireSaasAdminPage } from '@/lib/admin/auth';
import { signOut } from '@/lib/auth/actions';
import { AdminNavigation } from './navigation';

export const instant = false;

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireSaasAdminPage();

  return (
    <div className="min-h-svh md:flex">
      <aside className="border-sidebar-border bg-sidebar text-sidebar-foreground flex flex-col gap-5 border-b p-5 md:w-68 md:shrink-0 md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-2">
          <p className="font-heading text-lg font-semibold">ThyWedding</p>
          <Badge variant="secondary">SaaS Admin</Badge>
        </div>
        <AdminNavigation />
        <Separator className="mt-auto" />
        <form action={signOut}>
          <Button type="submit" variant="link" className="px-0">
            Sign out
          </Button>
        </form>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
    </div>
  );
}
