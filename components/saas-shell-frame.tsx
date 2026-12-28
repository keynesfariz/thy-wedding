'use client';

import { ViewTransition, type ReactNode } from 'react';
import './saas-shell.css';
import {
  LogOutIcon,
  MenuIcon,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { cn } from 'cn';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  SaasShellExpandedScope,
  SaasShellProvider,
  useSaasShell,
} from './saas-shell-state';

type SaasShellFrameProps = {
  collapsible?: boolean;
  initialCollapsed?: boolean;
  mobileMenuLabel?: string;
  mobileSheetTitle?: string;
  sidebarHeader: ReactNode;
  sidebarTop?: ReactNode;
  sidebarNav: ReactNode;
  sidebarFooterTop?: ReactNode;
  headerLeft: ReactNode;
  headerRight?: ReactNode;
  signOutAction: () => void | Promise<void>;
  children: ReactNode;
};

function SidebarToggleButton() {
  const { collapsed, collapsible, toggleCollapsed, shortcutLabel } =
    useSaasShell();
  if (!collapsible) return null;

  const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
  const Icon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={label}
            aria-expanded={!collapsed}
            className="text-muted-foreground hover:bg-muted/60 hover:text-foreground shrink-0"
            onClick={toggleCollapsed}
          />
        }>
        <Icon className="size-4" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent side={collapsed ? 'right' : 'bottom'}>
        <span>{label}</span>
        <kbd
          data-slot="kbd"
          className="bg-background/20 text-background px-1.5 py-0.5 font-mono text-[11px]">
          {shortcutLabel}
        </kbd>
      </TooltipContent>
    </Tooltip>
  );
}

function SignOutControl({
  action,
  rail,
}: {
  action: () => void | Promise<void>;
  rail: boolean;
}) {
  if (rail) {
    return (
      <form action={action} className="flex justify-center">
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                type="submit"
                variant="ghost"
                size="icon-sm"
                aria-label="Sign out"
                className="text-muted-foreground hover:bg-muted/60 hover:text-foreground size-9"
              />
            }>
            <LogOutIcon className="size-4" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent side="right">Sign out</TooltipContent>
        </Tooltip>
      </form>
    );
  }

  return (
    <form action={action}>
      <Button
        type="submit"
        variant="ghost"
        size="sm"
        className="text-muted-foreground hover:bg-muted/60 hover:text-foreground h-8 w-full justify-start gap-2.5 px-2.5 text-sm font-medium">
        <LogOutIcon className="size-4 shrink-0" aria-hidden="true" />
        <span>Sign out</span>
      </Button>
    </form>
  );
}

function DesktopSidebar({
  sidebarHeader,
  sidebarTop,
  sidebarNav,
  sidebarFooterTop,
  signOutAction,
}: {
  sidebarHeader: ReactNode;
  sidebarTop?: ReactNode;
  sidebarNav: ReactNode;
  sidebarFooterTop?: ReactNode;
  signOutAction: () => void | Promise<void>;
}) {
  const { collapsed } = useSaasShell();

  return (
    <aside
      data-sidebar-state={collapsed ? 'collapsed' : 'expanded'}
      className={cn(
        'bg-background hidden flex-col border-r transition-[width] duration-200 ease-out motion-reduce:transition-none md:sticky md:top-0 md:flex md:h-svh md:shrink-0',
        collapsed ? 'md:w-14 md:px-2 md:py-3' : 'md:w-64 md:px-3 md:py-4',
      )}>
      <div
        className={cn(
          'flex items-center gap-2',
          collapsed ? 'justify-center pb-2' : 'justify-between',
        )}>
        {!collapsed && <div className="min-w-0 flex-1">{sidebarHeader}</div>}
        <SidebarToggleButton />
      </div>
      {!collapsed && sidebarTop}
      <div className="min-h-0 flex-1 overflow-y-auto">{sidebarNav}</div>
      <div className="mt-3 flex flex-col gap-2 pt-2">
        {sidebarFooterTop}
        <Separator />
        <SignOutControl action={signOutAction} rail={collapsed} />
      </div>
    </aside>
  );
}

function MobileNavigationSheet({
  mobileMenuLabel,
  mobileSheetTitle,
  sidebarHeader,
  sidebarTop,
  sidebarNav,
  sidebarFooterTop,
  signOutAction,
}: {
  mobileMenuLabel: string;
  mobileSheetTitle: string;
  sidebarHeader: ReactNode;
  sidebarTop?: ReactNode;
  sidebarNav: ReactNode;
  sidebarFooterTop?: ReactNode;
  signOutAction: () => void | Promise<void>;
}) {
  const { mobileOpen, setMobileOpen } = useSaasShell();

  return (
    <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
      <SheetTrigger
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            aria-label={mobileMenuLabel}
            className="shrink-0 md:hidden"
          />
        }>
        <MenuIcon className="size-4" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="left"
        className="flex w-72 max-w-[85vw] flex-col gap-0 p-0 md:hidden">
        <SheetHeader className="border-b px-4 py-3 pr-12">
          <SheetTitle className="sr-only">{mobileSheetTitle}</SheetTitle>
          <SheetDescription className="sr-only">
            Dashboard navigation, resources, and account actions
          </SheetDescription>
          {sidebarHeader}
        </SheetHeader>
        <SaasShellExpandedScope>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-3">
            {sidebarTop}
            <div className="min-h-0 flex-1">{sidebarNav}</div>
          </div>
          <div className="flex flex-col gap-2 border-t p-3">
            {sidebarFooterTop}
            <Separator />
            <SignOutControl action={signOutAction} rail={false} />
          </div>
        </SaasShellExpandedScope>
      </SheetContent>
    </Sheet>
  );
}

export function SaasShellFrame({
  collapsible = false,
  initialCollapsed = false,
  mobileMenuLabel = 'Menu',
  mobileSheetTitle = 'Navigation',
  sidebarHeader,
  sidebarTop,
  sidebarNav,
  sidebarFooterTop,
  headerLeft,
  headerRight,
  signOutAction,
  children,
}: SaasShellFrameProps) {
  return (
    <SaasShellProvider
      collapsible={collapsible}
      initialCollapsed={initialCollapsed}>
      <div className="bg-background min-h-svh md:flex">
        <DesktopSidebar
          sidebarHeader={sidebarHeader}
          sidebarTop={sidebarTop}
          sidebarNav={sidebarNav}
          sidebarFooterTop={sidebarFooterTop}
          signOutAction={signOutAction}
        />
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="bg-background/95 sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-sm md:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <MobileNavigationSheet
                mobileMenuLabel={mobileMenuLabel}
                mobileSheetTitle={mobileSheetTitle}
                sidebarHeader={sidebarHeader}
                sidebarTop={sidebarTop}
                sidebarNav={sidebarNav}
                sidebarFooterTop={sidebarFooterTop}
                signOutAction={signOutAction}
              />
              {headerLeft}
            </div>
            {headerRight && (
              <div className="flex shrink-0 items-center gap-2.5">
                {headerRight}
              </div>
            )}
          </header>
          <ViewTransition>
            <div className="min-w-0 flex-1 p-5 md:px-8 md:py-6">{children}</div>
          </ViewTransition>
        </main>
      </div>
    </SaasShellProvider>
  );
}
