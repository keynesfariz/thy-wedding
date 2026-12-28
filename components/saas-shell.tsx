import type { ReactNode } from 'react';
import { signOut } from '@/lib/auth/actions';
import { SaasShellFrame } from './saas-shell-frame';

export function SaasShell({
  collapsible,
  initialCollapsed,
  mobileMenuLabel,
  mobileSheetTitle,
  sidebarHeader,
  sidebarTop,
  sidebarNav,
  sidebarFooterTop,
  headerLeft,
  headerRight,
  children,
}: {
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
  children: ReactNode;
}) {
  return (
    <SaasShellFrame
      collapsible={collapsible}
      initialCollapsed={initialCollapsed}
      mobileMenuLabel={mobileMenuLabel}
      mobileSheetTitle={mobileSheetTitle}
      sidebarHeader={sidebarHeader}
      sidebarTop={sidebarTop}
      sidebarNav={sidebarNav}
      sidebarFooterTop={sidebarFooterTop}
      headerLeft={headerLeft}
      headerRight={headerRight}
      signOutAction={signOut}>
      {children}
    </SaasShellFrame>
  );
}
