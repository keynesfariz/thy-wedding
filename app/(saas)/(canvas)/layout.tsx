export const instant = false;

export default function CanvasLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <main className="flex h-dvh w-full flex-col overflow-hidden">
      {children}
    </main>
  );
}
