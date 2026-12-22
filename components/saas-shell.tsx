import type { ReactNode } from 'react';
import { LogOutIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { signOut } from '@/lib/auth/actions';

export function SaasShell({
  sidebarHeader,
  sidebarTop,
  sidebarNav,
  sidebarFooterTop,
  headerLeft,
  headerRight,
  children,
}: {
  sidebarHeader: ReactNode;
  sidebarTop?: ReactNode;
  sidebarNav: ReactNode;
  sidebarFooterTop?: ReactNode;
  headerLeft: ReactNode;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="bg-background min-h-svh md:flex">
      <aside className="bg-background flex flex-col border-b px-4 py-3 md:sticky md:top-0 md:h-svh md:w-64 md:shrink-0 md:border-r md:border-b-0 md:px-3 md:py-4">
        {sidebarHeader}
        {sidebarTop}
        <div className="min-h-0 flex-1 overflow-y-auto">{sidebarNav}</div>
        <div className="mt-4 hidden border-t pt-3 md:block">
          {sidebarFooterTop}
          <form action={signOut} className="mt-1">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="text-muted-foreground hover:bg-muted/60 hover:text-foreground h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium">
              <LogOutIcon className="size-4 shrink-0" aria-hidden="true" />
              <span>Sign out</span>
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="bg-background/95 sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-5 backdrop-blur-sm md:px-8">
          {headerLeft}
          {headerRight && (
            <div className="flex shrink-0 items-center gap-2.5">
              {headerRight}
            </div>
          )}
        </header>
        <div className="min-w-0 flex-1 p-5 md:px-8 md:py-6">{children}</div>
      </main>
    </div>
  );
}
