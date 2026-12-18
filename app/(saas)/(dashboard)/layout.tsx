import { signOut } from '@/lib/auth/actions';
import { requireUser } from '@/lib/auth/session';
export const instant = false;

export default async function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireUser();
  return (
    <div className="flex min-h-svh">
      <aside className="
        hidden w-60 border-r border-sidebar-border bg-sidebar p-4
        text-sidebar-foreground
        md:block
      ">
        <div className="font-heading text-sm font-semibold">ThyWedding</div>
      </aside>
      <main className="flex-1">
        {children}
        <form action={signOut}>
          <button className="p-3 text-sm underline" type="submit">
            Sign out
          </button>
        </form>
      </main>
    </div>
  );
}
