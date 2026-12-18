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
      <aside className="
        hidden w-60 border-r border-sidebar-border bg-sidebar p-4
        text-sidebar-foreground
        md:block
      ">
        <div className="font-heading text-sm font-semibold">
          ThyWedding Admin
        </div>
      </aside>
      <main className="flex-1">{children}</main>
    </div>
  );
}
