import { AccountLink } from './account-link';
import Link from 'next/link';

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b border-border px-6 py-4">
        <div className="
          mx-auto flex w-full max-w-6xl items-center justify-between
        ">
          <Link href="/" className="font-heading text-base font-semibold">
            ThyWedding
          </Link>
          <nav className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link href="/gallery">Shared Gallery</Link>
            <AccountLink />
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="
        border-t border-border px-6 py-4 text-xs text-muted-foreground
      ">
        <div className="mx-auto w-full max-w-6xl">ThyWedding</div>
      </footer>
    </div>
  );
}
