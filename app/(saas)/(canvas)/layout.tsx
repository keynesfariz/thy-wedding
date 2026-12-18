import { requireUser } from '@/lib/auth/session';
export const instant = false;

export default async function CanvasLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireUser();
  return (
    <main className="flex h-dvh w-full flex-col overflow-hidden">
      {children}
    </main>
  );
}
