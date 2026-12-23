'use client';
// Throwaway review of three Home landing cues at /prototype/home-order?variant=A, B or C.
import { ArrowDown, ChevronLeft, ChevronRight, Undo2 } from 'lucide-react';
import { MotionConfig } from 'motion/react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/saas-page-header';
import { cn } from '@/lib/utils';
import { first, last, pages, useOrder } from './sample';
import { Root } from './sortable';
import { Fixed, Section, type Settings } from './rows';

const modes = ['A', 'B', 'C'];
const labels = ['Compact', 'Numbered', 'Neighbors'];
function cycle(index: number, delta: number) {
  const url = new URL(location.href);
  url.searchParams.set(
    'variant',
    modes[(index + delta + modes.length) % modes.length],
  );
  history.replaceState(null, '', url);
}
function Switcher({ mode }: { mode: string }) {
  const index = modes.indexOf(mode);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const delta = new Map([
        ['ArrowLeft', -1],
        ['ArrowRight', 1],
      ]).get(event.key);
      if (!delta || event.defaultPrevented) return;
      if (
        ['Alt', 'Control', 'Meta', 'Shift'].some((key) =>
          event.getModifierState(key),
        )
      )
        return;
      if (
        document.querySelector(
          '[data-moving], [role="alertdialog"][data-open], input:focus, textarea:focus, [contenteditable]:focus',
        )
      )
        return;
      cycle(index, delta);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index]);
  return (
    <div
      data-tools
      className="bg-foreground text-background fixed inset-x-0 bottom-3 z-20 mx-auto flex w-fit max-w-full items-center gap-1 rounded-full p-1 text-sm font-medium shadow-lg">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Previous variant"
        onClick={() => cycle(index, -1)}>
        <ChevronLeft />
      </Button>
      <span className="min-w-0 text-center wrap-anywhere" aria-live="polite">
        {mode} · {labels[index]}
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Next variant"
        onClick={() => cycle(index, 1)}>
        <ChevronRight />
      </Button>
    </div>
  );
}

function Neighbors({ active, order }: { active: string; order: string[] }) {
  const i = order.indexOf(active);
  return (
    <div className="bg-card flex flex-col gap-2 rounded-xl border p-4 max-lg:pointer-events-none max-lg:fixed max-lg:inset-x-3 max-lg:bottom-3 max-lg:z-30 max-lg:shadow-md lg:sticky lg:top-4">
      <h2 className="font-semibold max-lg:hidden">Drop location</h2>
      {active ? (
        <div className="flex flex-wrap items-center gap-2 text-sm lg:flex-col lg:items-start">
          {order[i - 1] ?? 'Hero'}
          <ArrowDown className="size-4 max-lg:-rotate-90" />
          <strong className="font-semibold">{active}</strong>
          <ArrowDown className="size-4 max-lg:-rotate-90" />
          {order[i + 1] ?? 'Footer'}
        </div>
      ) : (
        <p className="text-foreground/65 text-sm">
          Pick up a section to see what comes before and after it.
        </p>
      )}
    </div>
  );
}

function Layout({
  order,
  active,
  settings,
}: {
  order: string[];
  active: string;
  settings: Settings;
}) {
  const { mode } = settings;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-3">
      <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
        <div
          className={cn(
            'bg-card rounded-xl',
            mode !== 'B' && 'overflow-clip border',
          )}>
          <Fixed names={first} settings={settings} />
          <ol
            aria-label="Home sections"
            className={
              mode === 'B' ? 'flex flex-col gap-1.5 py-2' : 'divide-y border-y'
            }>
            {order.map((name, index) => (
              <Section
                key={name}
                name={name}
                index={index}
                active={active === name}
                settings={settings}
              />
            ))}
          </ol>
          <Fixed names={last} settings={settings} />
        </div>
        {mode === 'C' && <Pages settings={settings} />}
      </div>
      {mode === 'C' ? (
        <div className={cn('lg:sticky lg:top-4', !active && 'hidden lg:block')}>
          <Neighbors active={active} order={order} />
        </div>
      ) : (
        <Pages settings={settings} />
      )}
    </div>
  );
}
function Pages({ settings }: { settings: Settings }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-heading text-lg font-medium">Dedicated pages</h2>
      <div className="rounded-xl border">
        <Fixed page names={pages} settings={settings} />
      </div>
    </section>
  );
}

export function HomePrototype() {
  const key = useSearchParams().get('variant') ?? 'A';
  const mode = modes.includes(key) ? key : 'A';
  const [owner, setOwner] = useState(true);
  const [hidden, setHidden] = useState(['Entourage', 'Video', 'Gifts']);
  const { order, change, undo, message, fail, setFail } = useOrder();
  function toggle(name: string) {
    setHidden((list) =>
      list.includes(name)
        ? list.filter((entry) => entry !== name)
        : [...list, name],
    );
  }
  const settings = { mode, owner, hidden, toggle };
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex max-w-5xl flex-col gap-5 px-3 pb-44 has-data-moving:**:data-tools:invisible sm:px-6">
        <header className="flex flex-wrap items-center justify-between gap-1 border-b py-2 text-sm">
          <span className="font-heading font-medium">
            ThyWedding{' '}
            <span className="text-muted-foreground font-sans text-xs">
              / Sample Wedding · Prototype
            </span>
          </span>
          <div className="flex flex-wrap items-center gap-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setOwner(!owner)}
              title="Switch sample role">
              {owner ? 'Owner' : 'Collaborator'}
            </Button>
            <Button
              size="sm"
              variant={fail ? 'destructive' : 'outline'}
              aria-pressed={fail}
              onClick={() => setFail(!fail)}>
              {fail ? 'Next save will fail' : 'Fail next save'}
            </Button>
          </div>
        </header>
        <PageHeader
          title="Home Order & Features"
          description="Drag a handle or use the arrows. Changes save automatically."
        />
        <span id="reorder-help" className="sr-only">
          Press Space to pick up, arrow keys to move, Space to drop or Escape to
          cancel.
        </span>
        <Root value={order} onValueChange={change}>
          {({ order, active }) => (
            <Layout order={order} active={active} settings={settings} />
          )}
        </Root>
        <div
          data-tools
          className="pointer-events-none fixed inset-x-0 bottom-17 z-10 flex justify-center px-3">
          <div
            className={cn(
              'bg-popover pointer-events-auto flex max-w-full flex-wrap items-center gap-3 rounded-xl text-sm',
              message && 'border px-3 py-2 shadow-md',
              message.startsWith('Save') && 'text-destructive',
            )}>
            <span role="status">{message}</span>
            {undo && (
              <Button variant="secondary" size="sm" onClick={undo}>
                <Undo2 data-icon="inline-start" />
                Undo
              </Button>
            )}
          </div>
        </div>
        <Switcher mode={mode} />
      </main>
    </MotionConfig>
  );
}
