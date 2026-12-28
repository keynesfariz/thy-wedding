'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { MotionConfig } from 'motion/react';
import { SIDEBAR_COLLAPSED_COOKIE } from './saas-shell-constants';

type SaasShellContextValue = {
  collapsed: boolean;
  collapsible: boolean;
  toggleCollapsed: () => void;
  mobileOpen: boolean;
  setMobileOpen: (open: boolean) => void;
  closeMobile: () => void;
  shortcutLabel: string;
};

const defaultContext: SaasShellContextValue = {
  collapsed: false,
  collapsible: false,
  toggleCollapsed: () => {},
  mobileOpen: false,
  setMobileOpen: () => {},
  closeMobile: () => {},
  shortcutLabel: 'Ctrl+B',
};

const SaasShellContext = createContext<SaasShellContextValue>(defaultContext);

const subscribeEmpty = () => () => {};

function getShortcutLabel() {
  if (typeof navigator === 'undefined') return 'Ctrl+B';
  return /mac|iphone|ipad|ipod/i.test(navigator.platform) ? '⌘B' : 'Ctrl+B';
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function persistCollapsedCookie(collapsed: boolean) {
  document.cookie = `${SIDEBAR_COLLAPSED_COOKIE}=${collapsed ? '1' : '0'}; path=/; max-age=31536000; SameSite=Lax`;
}

export function SaasShellProvider({
  collapsible = false,
  initialCollapsed = false,
  children,
}: {
  collapsible?: boolean;
  initialCollapsed?: boolean;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(collapsible && initialCollapsed);
  const [mobileOpen, setMobileOpen] = useState(false);
  const shortcutLabel = useSyncExternalStore(
    subscribeEmpty,
    getShortcutLabel,
    () => 'Ctrl+B',
  );

  // Close transient mobile drawer when a cached route hides under <Activity>.
  useLayoutEffect(() => () => setMobileOpen(false), []);

  const toggleCollapsed = useCallback(() => {
    if (!collapsible) return;
    setCollapsed((prev) => {
      const next = !prev;
      persistCollapsedCookie(next);
      return next;
    });
  }, [collapsible]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useEffect(() => {
    if (!collapsible) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const hasModifier = event.metaKey || event.ctrlKey;
      if (
        !hasModifier ||
        event.altKey ||
        event.shiftKey ||
        event.defaultPrevented ||
        event.key.toLowerCase() !== 'b' ||
        isEditableTarget(event.target)
      ) {
        return;
      }
      event.preventDefault();
      toggleCollapsed();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapsible, toggleCollapsed]);

  const value = useMemo<SaasShellContextValue>(
    () => ({
      collapsed: collapsible ? collapsed : false,
      collapsible,
      toggleCollapsed,
      mobileOpen,
      setMobileOpen,
      closeMobile,
      shortcutLabel,
    }),
    [
      collapsed,
      collapsible,
      toggleCollapsed,
      mobileOpen,
      closeMobile,
      shortcutLabel,
    ],
  );

  return (
    <MotionConfig reducedMotion="user">
      <SaasShellContext.Provider value={value}>
        {children}
      </SaasShellContext.Provider>
    </MotionConfig>
  );
}

export function SaasShellExpandedScope({ children }: { children: ReactNode }) {
  const parent = useContext(SaasShellContext);
  const value = useMemo<SaasShellContextValue>(
    () => ({ ...parent, collapsed: false }),
    [parent],
  );
  return (
    <SaasShellContext.Provider value={value}>
      {children}
    </SaasShellContext.Provider>
  );
}

export function useSaasShell() {
  return useContext(SaasShellContext);
}
