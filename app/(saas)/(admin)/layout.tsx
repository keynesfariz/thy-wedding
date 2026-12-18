import { notFound } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
export const instant = false;

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await requireUser();
  if (user.app_metadata.is_saas_admin !== true) notFound();
  return (
    <div className="flex min-h-svh">
      <aside className="border-sidebar-border bg-sidebar text-sidebar-foreground hidden w-60 border-r p-4 md:block">
        <div className="font-heading text-sm font-semibold">
          ThyWedding Admin
        </div>
      </aside>
      <main className="flex-1">{children}</main>
    </div>
  );
}
