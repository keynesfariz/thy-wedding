import { AccountLink } from './account-link';
import Link from 'next/link';

export default function MarketingLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-border bg-background/95 sticky top-0 z-10 border-b px-6 py-4 backdrop-blur-xs">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
          <Link
            href="/"
            className="font-heading shrink-0 text-base font-semibold tracking-tight">
            ThyWedding
          </Link>
          <nav
            aria-label="Primary"
            className="text-muted-foreground flex items-center gap-4 text-sm sm:gap-6">
            <Link
              href="/#how-it-works"
              className="hover:text-foreground hidden transition-colors md:inline">
              How it Works
            </Link>
            <Link
              href="/#pricing"
              className="hover:text-foreground hidden transition-colors md:inline">
              Pricing
            </Link>
            <Link
              href="/#faq"
              className="hover:text-foreground hidden transition-colors md:inline">
              FAQ
            </Link>
            <Link
              href="/gallery"
              className="hover:text-foreground transition-colors">
              Shared Gallery
            </Link>
            <AccountLink />
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-border text-muted-foreground border-t px-6 py-10 text-xs">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <span className="font-heading text-foreground text-sm font-semibold">
              ThyWedding
            </span>
            <p>
              Editorial digital wedding invitations with AI Design Canvas,
              modular IDR pricing, and Smart RSVP.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-4">
            <Link href="/#how-it-works" className="hover:text-foreground">
              How it Works
            </Link>
            <Link href="/#pricing" className="hover:text-foreground">
              Pricing
            </Link>
            <Link href="/gallery" className="hover:text-foreground">
              Shared Gallery
            </Link>
            <Link href="/#faq" className="hover:text-foreground">
              FAQ
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
