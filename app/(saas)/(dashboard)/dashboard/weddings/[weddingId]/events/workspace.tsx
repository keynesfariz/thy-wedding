'use client';

import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react';
import { PageHeader } from '@/components/saas-page-header';
import {
  ShellBreadcrumb,
  type BreadcrumbLink,
} from '@/components/saas-shell-nav';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function breadcrumbClick(action: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    action();
  };
}

export type WorkspaceSection = {
  id: string;
  name: string;
  dirty?: boolean;
  keepMounted?: boolean;
  body: ReactNode;
};

export function TabbedWorkspace({
  parents,
  currentLabel,
  title,
  badge,
  subtitle,
  sections,
  activeTab,
  onTabChange,
  tabListLabel = 'Sections',
}: {
  parents: BreadcrumbLink[];
  currentLabel: string;
  title: string;
  badge: string;
  subtitle: string;
  sections: WorkspaceSection[];
  activeTab: string;
  onTabChange: (id: string) => void;
  tabListLabel?: string;
}) {
  const pending = sections.filter((s) => s.dirty).map((s) => s.name);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const prevTabRef = useRef(activeTab);

  useEffect(() => {
    if (prevTabRef.current === activeTab) return;
    prevTabRef.current = activeTab;
    const selected = tablistRef.current?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]',
    );
    selected?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [activeTab]);

  function handleTabChange(next: string | null) {
    if (!next) return;
    onTabChange(next);
    const tablist = tablistRef.current;
    if (tablist && tablist.getBoundingClientRect().top === 0) {
      window.scrollTo(0, 0);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ShellBreadcrumb parents={parents} currentLabel={currentLabel} />
      <PageHeader
        title={title}
        badge={
          <>
            <Badge variant="secondary">{badge}</Badge>
            <span
              role="status"
              className="text-primary ml-auto w-16 text-right text-xs font-medium">
              {pending.length > 0 && (
                <>
                  Unsaved
                  <span className="sr-only"> · {pending.join(', ')}</span>
                </>
              )}
            </span>
          </>
        }
        description={subtitle}
      />
      <Tabs
        className="min-w-0 gap-6"
        value={activeTab}
        onValueChange={handleTabChange}>
        <TabsList
          ref={tablistRef}
          aria-label={tabListLabel}
          variant="line"
          className="bg-background sticky top-0 z-10 w-full justify-start gap-6 overflow-x-auto overflow-y-hidden border-b p-0 group-data-horizontal/tabs:h-11 group-data-horizontal/tabs:flex-nowrap">
          {sections.map((section) => (
            <TabsTrigger
              key={section.id}
              value={section.id}
              className="aria-selected:text-foreground after:bg-primary h-full flex-none gap-1.5 rounded-none border-0 px-0 group-data-horizontal/tabs:after:bottom-0 last:mr-3 focus-visible:ring-inset">
              <span>{section.name}</span>
              <span
                className={
                  section.dirty
                    ? 'bg-primary size-1.5 shrink-0 rounded-full'
                    : 'size-1.5 shrink-0 rounded-full opacity-0'
                }>
                {section.dirty && <span className="sr-only">Unsaved</span>}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        {sections.map((section) => (
          <TabsContent
            key={section.id}
            value={section.id}
            keepMounted={section.keepMounted}
            className="min-w-0">
            {section.body}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
