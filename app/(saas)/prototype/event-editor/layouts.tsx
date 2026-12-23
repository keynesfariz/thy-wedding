import { useEffect, type ReactNode } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  ChevronDown,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { cn } from '@/lib/utils';

import { Tabs, TabsContent, TabsTrigger, TabsList } from '@/components/ui/tabs';
export const variants = ['A', 'B', 'C', 'D'];
const names = ['Section menu', 'Overview', 'One page', 'Tabs'];
export function Switcher({ variant }: { variant: string }) {
  const index = variants.indexOf(variant);
  function cycle(delta: number) {
    const url = new URL(location.href);
    url.searchParams.set(
      'variant',
      variants[(index + delta + variants.length) % variants.length],
    );
    history.replaceState(null, '', url);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const delta = (
        { ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>
      )[e.key];
      if (!delta || e.defaultPrevented) return;
      if (
        ['Alt', 'Meta', 'Control', 'Shift'].some((k) => e.getModifierState(k))
      )
        return;
      if (
        document.querySelector(
          '[role="tab"]:focus,input:focus,textarea:focus,select:focus,[contenteditable]:focus,[data-moving],[role="dialog"][data-open],dialog[open]',
        )
      )
        return;
      cycle(delta);
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  return (
    <div className="bg-foreground text-background fixed inset-x-0 bottom-3 z-20 mx-auto flex w-fit items-center gap-1 rounded-full p-1 text-sm shadow-lg">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous variant"
        onClick={() => cycle(-1)}>
        <ChevronLeft />
      </Button>
      <span aria-live="polite">
        {variant} · {names[index]}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next variant"
        onClick={() => cycle(1)}>
        <ChevronRight />
      </Button>
    </div>
  );
}
export type Section = {
  name: string;
  summary: string;
  body: ReactNode;
  dirty?: boolean;
};
type Nav = {
  sections: Section[];
  current: number;
  go: (index: number) => void;
};
function Panel({ section, index }: { section: Section; index: number }) {
  return (
    <section
      id={'section-' + index}
      tabIndex={-1}
      className="grid min-w-0 scroll-mt-20 gap-4 outline-none">
      <h2 className="font-heading flex flex-wrap items-center gap-2 text-xl font-semibold">
        {section.name}
        {section.dirty && (
          <span className="text-primary text-sm font-medium">Unsaved</span>
        )}
      </h2>
      {section.body}
    </section>
  );
}
function label(section: Section) {
  return section.name + (section.dirty ? ' · Unsaved' : '');
}
function Menu({ sections, current, go }: Nav) {
  return (
    <NativeSelect
      className="w-full"
      aria-label="Section"
      value={current}
      onChange={(e) => go(Number(e.target.value))}>
      {current === -1 && (
        <NativeSelectOption value="-1" disabled>
          Choose section
        </NativeSelectOption>
      )}
      {sections.map((section, i) => (
        <NativeSelectOption key={section.name} value={i}>
          {label(section)}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
export function SectionMenu(props: Nav) {
  const { sections, current, go } = props;
  return (
    <div className="grid items-start gap-5 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-10">
      <nav
        aria-label="Sections"
        className="sticky top-3 hidden flex-col gap-1 md:flex">
        {sections.map((section, i) => (
          <Button
            key={section.name}
            aria-current={current === i ? 'page' : undefined}
            variant={current === i ? 'secondary' : 'ghost'}
            onClick={() => go(i)}
            className="h-auto min-h-11 justify-between text-left whitespace-normal">
            {label(section)}
            <ChevronRight data-icon="inline-end" />
          </Button>
        ))}
      </nav>
      <div className="bg-background sticky top-0 z-10 py-2 md:hidden">
        <Menu {...props} />
      </div>
      <Panel section={sections[current]} index={current} key={current} />
    </div>
  );
}
export function Overview({
  sections,
  current,
  go,
  overview,
  back,
}: Nav & { overview: boolean; back: () => void }) {
  if (overview)
    return (
      <nav aria-label="Sections" className="flex flex-col divide-y border-y">
        {sections.map((section, i) => (
          <Button
            variant="ghost"
            key={section.name}
            onClick={() => go(i)}
            className="h-auto justify-between rounded-none px-1 py-4 text-left whitespace-normal">
            <span className="grid gap-1">
              <strong>{label(section)}</strong>
              <span className="text-foreground/70 font-normal">
                {section.summary}
              </span>
            </span>
            <ChevronRight />
          </Button>
        ))}
      </nav>
    );
  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <Button className="w-fit" variant="outline" onClick={back}>
        <ArrowLeft data-icon="inline-start" />
        All sections
      </Button>
      <Panel key={current} section={sections[current]} index={current} />
    </div>
  );
}
export function OnePage({ sections, current, go }: Nav) {
  return (
    <div className="mx-auto max-w-4xl">
      <nav
        aria-label="Jump to section"
        className="bg-background sticky top-0 z-10 mb-5 flex flex-wrap gap-2 border-b py-2">
        <div className="flex w-full items-center gap-2 lg:hidden">
          <span className="shrink-0 text-sm">Jump to</span>
          <Menu sections={sections} current={-1} go={go} />
        </div>
        {sections.map((section, i) => (
          <Button
            key={section.name}
            size="sm"
            variant="ghost"
            className={cn('hidden lg:flex', i === current && 'bg-secondary')}
            onClick={() => go(i)}>
            {section.name}
            <ChevronDown data-icon="inline-end" />
          </Button>
        ))}
      </nav>
      <div className="grid gap-8 divide-y [&>section]:pb-8">
        {sections.map((section, i) => (
          <Panel key={section.name} section={section} index={i} />
        ))}
      </div>
    </div>
  );
}

export function Tabbed({ sections, current, go }: Nav) {
  return (
    <Tabs
      className="mx-auto max-w-4xl min-w-0 gap-6"
      value={sections[current].name}
      onValueChange={(name) => go(sections.findIndex((s) => s.name === name))}>
      <TabsList
        aria-label="Sections"
        variant="line"
        className="bg-background sticky top-0 z-10 w-full justify-start overflow-x-auto border-b group-data-horizontal/tabs:h-13">
        {sections.map((section) => (
          <TabsTrigger
            key={section.name}
            value={section.name}
            className="aria-selected:text-foreground aria-selected:after:bg-primary flex-none aria-selected:after:inset-x-2 aria-selected:after:bottom-0 aria-selected:after:h-0.5 aria-selected:after:opacity-100">
            {section.name}
            {section.dirty && (
              <span className="bg-primary size-1.5 rounded-full">
                <span className="sr-only">Unsaved</span>
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((section) => (
        <TabsContent
          key={section.name}
          value={section.name}
          keepMounted
          className="min-w-0">
          {section.body}
        </TabsContent>
      ))}
    </Tabs>
  );
}
