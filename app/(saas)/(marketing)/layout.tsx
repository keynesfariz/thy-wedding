import { AccountLink } from './account-link';
import Link from 'next/link';

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-border border-b px-6 py-4">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between">
          <Link href="/" className="font-heading text-base font-semibold">
            ThyWedding
          </Link>
          <nav className="text-muted-foreground flex items-center gap-4 text-sm">
            <Link href="/gallery">Shared Gallery</Link>
            <AccountLink />
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-border text-muted-foreground border-t px-6 py-4 text-xs">
        <div className="mx-auto w-full max-w-6xl">ThyWedding</div>
      </footer>
    </div>
  );
}
