import type { ReactNode } from 'react';
import Link from 'next/link';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth/actions';

export function SaasTopbarShell({
  currentLabel,
  backHref = '/dashboard',
  backLabel = 'Dashboard',
  maxWidthClassName = 'max-w-4xl',
  children,
}: {
  currentLabel: string;
  backHref?: string;
  backLabel?: string;
  maxWidthClassName?: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-background flex min-h-svh flex-col">
      <header className="bg-background/95 sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-sm md:px-8">
        <div className="flex min-w-0 items-center gap-2.5 text-sm">
          <Link
            href={backHref}
            className="font-heading text-foreground shrink-0 text-lg tracking-tight">
            ThyWedding
          </Link>
          <span className="text-muted-foreground/60" aria-hidden="true">
            /
          </span>
          <Link
            href={backHref}
            className="text-muted-foreground hover:text-foreground hidden truncate transition-colors sm:inline">
            {backLabel}
          </Link>
          <span
            className="text-muted-foreground/60 hidden sm:inline"
            aria-hidden="true">
            /
          </span>
          <span className="text-foreground truncate font-medium">
            {currentLabel}
          </span>
        </div>
        <form action={signOut} className="shrink-0">
          <Button variant="outline" size="sm" type="submit">
            Sign out
          </Button>
        </form>
      </header>
      <main
        className={cn(
          'mx-auto flex w-full flex-1 flex-col gap-6 p-5 md:p-8',
          maxWidthClassName,
        )}>
        {children}
      </main>
    </div>
  );
}
