export const instant = false;

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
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
