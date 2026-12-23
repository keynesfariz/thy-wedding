'use client';
// Throwaway Event editor comparison at /prototype/event-editor?variant=A, B, C or D.
import { startTransition, useState, ViewTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { MotionConfig } from 'motion/react';
import { Heart } from 'lucide-react';
import { EventTrail, GuestLinks } from './navigation';
import { PageHeader } from '@/components/saas-page-header';
import { Badge } from '@/components/ui/badge';
import { Attire, LabelEditor } from './attire';
import { Entries } from './collection';
import { CountdownSettings, useCountdown } from './countdown';
import { DetailsForm } from './details';

import {
  SectionMenu,
  Tabbed,
  variants,
  Overview,
  OnePage,
  Switcher,
  type Section,
} from './layouts';
import { Schedule, GuestList } from './schedule';
import { focusOn } from './controls';
import { toast } from '@/components/ui/toast';
import {
  blank,
  chronological,
  create,
  day,
  examples,
  hours,
  library,
  preview,
  shared,
  collections,
  type Occasion,
  type Labels,
  type Dress,
} from './sample';

const noticeId = 'event-editor';
function notify(message: string) {
  toast.success(message, { id: noticeId, duration: 3000 });
}
function useWedding() {
  const [rows, set] = useState(examples);
  const ordered = chronological(rows);
  const countdown = useCountdown(ordered);
  const [defaults, saveDress] = useState(shared);
  const [labels, saveLabels] = useState<Partial<Labels>>({
    venue: 'Tempat acara',
  });
  const [photos, store] = useState(library);
  function add(name: string, url: string) {
    store({ ...photos, [name]: url });
  }
  function update(row: Occasion, notice: string) {
    set(rows.map((item) => (item.id === row.id ? row : item)));
    notify(notice);
  }
  function insert(row: Occasion) {
    set([...rows, row]);
    notify(row.details.title + ' created.');
  }
  return {
    rows: ordered,
    insert,
    update,
    countdown,
    defaults,
    saveDress,
    labels,
    saveLabels,
    assets: { photos, add },
  };
}
type Wedding = ReturnType<typeof useWedding>;
type Screen = { w: Wedding; variant: string; close: () => void };
function Workspace({
  variant,
  close,
  sections,
  title,
  subtitle,
  badge,
  guest,
}: Screen & {
  sections: Section[];
  title: string;
  subtitle: string;
  badge: string;
  guest?: { row: Occasion; back: () => void };
}) {
  const infoIndex = sections.findIndex((s) => s.name === 'Guest Information');
  const panel = useSearchParams().get('panel');
  const [current, select] = useState(
    panel === 'information' && infoIndex >= 0 ? infoIndex : 0,
  );
  const [overview, show] = useState(true);
  function go(index: number) {
    if (index < 0) return;
    select(index);
    show(variant !== 'B');
    if (variant === 'D') {
      if (
        document.querySelector('[role="tablist"]')?.getBoundingClientRect()
          .top === 0
      )
        window.scrollTo(0, 0);
      return;
    }
    requestAnimationFrame(() => {
      const el = document.getElementById('section-' + index);
      el?.focus({ preventScroll: true });
      if (variant === 'C') el?.scrollIntoView({ block: 'start' });
      else window.scrollTo(0, 0);
    });
  }
  const nav = { sections, current, go };
  const layouts: Record<string, React.ReactNode> = {
    A: <SectionMenu {...nav} />,
    B: <Overview {...nav} overview={overview} />,
    C: <OnePage {...nav} />,
    D: <Tabbed {...nav} />,
  };
  const pending = sections.filter((s) => s.dirty).map((s) => s.name);
  function leave() {
    if (
      !pending.length ||
      confirm('Discard unsaved changes to ' + pending.join(', ') + '?')
    )
      close();
  }
  return (
    <>
      <EventTrail
        variant={variant}
        title={title}
        leave={leave}
        section={
          variant === 'B' && !overview
            ? {
                name: sections[current].name,
                back: () => {
                  show(true);
                  window.scrollTo(0, 0);
                  focusOn('[aria-label="Sections"] button');
                },
              }
            : undefined
        }
        guest={guest && { id: guest.row.id }}
        resume={(information) => {
          guest?.back();
          go(information ? infoIndex : 0);
          focusOn(
            information ? '#view-guests' : '[role=tab][aria-selected=true]',
          );
        }}
      />
      {guest && <GuestList row={guest.row} />}
      <div hidden={!!guest} className="flex flex-col gap-5">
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
        <div>{layouts[variant]}</div>
      </div>
    </>
  );
}
function DressSection({
  w,
  row,
  draft,
  change,
}: {
  w: Wedding;
  row?: Occasion;
  draft: Dress | null;
  change: (d: Dress | null) => void;
}): Section {
  const affected = w.rows.filter((r) => !r.dress).map((r) => r.details.title);
  const scope =
    row?.details.title ??
    'Applies to ' + (affected.join(', ') || 'future events only');
  const dirty = draft !== (row ? row.dress : w.defaults);
  function save() {
    if (row)
      w.update(
        { ...row, dress: draft },
        row.details.title +
          (draft ? ' dress code saved.' : ' now uses the default dress code.'),
      );
    else if (draft) {
      w.saveDress(draft);
      notify('Wedding dress code saved. Custom dress codes stayed the same.');
    }
  }
  return {
    name: row ? 'Dress Code' : 'Default dress code',
    summary: draft?.title ?? 'General Settings · ' + w.defaults.title,
    dirty,
    body: (
      <Attire
        global={!row}
        scope={scope}
        labels={preview(w.labels)}
        defaults={w.defaults}
        assets={w.assets}
        dirty={dirty}
        draft={draft}
        change={change}
        save={save}
      />
    ),
  };
}
function Defaults(props: Screen) {
  const { w } = props;
  const [labels, change] = useState(w.labels);
  const [draft, set] = useState<Dress | null>(w.defaults);
  function save() {
    w.saveLabels(labels);
    notify('Labels saved for all events.');
  }
  const sections = [
    {
      name: 'Event labels',
      dirty: labels !== w.labels,
      summary: 'Invitation headings · Bahasa Indonesia',
      body: (
        <LabelEditor
          value={labels}
          change={change}
          save={save}
          dirty={labels !== w.labels}
        />
      ),
    },
    DressSection({ w, draft, change: set }),
    {
      name: 'Countdown',
      summary: w.countdown.enabled ? 'Shown on the invitation' : 'Hidden',
      body: (
        <CountdownSettings
          countdown={w.countdown}
          change={(enabled) => {
            w.countdown.toggle(enabled);
            notify(enabled ? 'Countdown enabled.' : 'Countdown hidden.');
          }}
        />
      ),
    },
  ];
  return (
    <Workspace
      {...props}
      badge="Wedding-wide"
      title="General Settings"
      subtitle="Manage event labels, the default dress code and the countdown for this wedding."
      sections={sections}
    />
  );
}
function Editor({ row, ...props }: Screen & { row: Occasion }) {
  const { w } = props;
  const d = row.details;
  const [value, change] = useState(d);
  const [draft, set] = useState(row.dress);
  const panel = useSearchParams().get('panel');
  const [guests, showGuests] = useState(panel === 'guests');
  const info = [day(d.date), hours(d)];
  if (w.countdown.enabled && w.countdown.pinned === row.id)
    info.push('Countdown pinned');
  const sections: Section[] = [
    {
      name: 'Details & Venue',
      summary: [day(d.date), d.venue].filter(Boolean).join(' · '),
      dirty: value !== d,
      body: (
        <DetailsForm
          value={value}
          dirty={value !== d}
          change={change}
          scope={d.title}
          save={() => {
            w.update({ ...row, details: value }, value.title + ' saved.');
          }}
        />
      ),
    },
    ...collections.map((kind) => ({
      name: kind,
      summary:
        row.items[kind].map((i) => i.title).join(' · ') ||
        'Add your first entry',
      body: (
        <Entries
          key={kind}
          scope={d.title}
          kind={kind}
          items={row.items[kind]}
          guestLinks={
            kind === 'Guest Information' && (
              <GuestLinks
                variant={props.variant}
                id={row.id}
                open={() => {
                  showGuests(true);
                  window.scrollTo(0, 0);
                  focusOn('#guest-heading');
                }}
              />
            )
          }
          save={(items) =>
            w.update(
              { ...row, items: { ...row.items, [kind]: items } },
              kind + ' saved for ' + d.title + '.',
            )
          }
        />
      ),
    })),
    DressSection({ w, row, draft, change: set }),
  ];
  return (
    <Workspace
      {...props}
      title={d.title}
      badge={d.visibility}
      subtitle={info.join(' · ')}
      sections={sections}
      guest={guests ? { row, back: () => showGuests(false) } : undefined}
    />
  );
}
function Creation({
  variant,
  w,
  open,
  close,
}: {
  variant: string;
  w: Wedding;
  open: (id: string) => void;
  close: () => void;
}) {
  const [d, change] = useState(blank);
  function createRow() {
    const row = create(d, w.rows.length);
    open(row.id);
    w.insert(row);
  }
  return (
    <>
      <EventTrail
        variant={variant}
        title="New event"
        leave={() => {
          if (d === blank || confirm('Discard this new event?')) close();
        }}
      />
      <PageHeader
        title="New event"
        description="Create the event to add a Rundown, dress code and guest details."
      />
      <DetailsForm
        value={d}
        change={change}
        dirty={d !== blank}
        scope=""
        save={createRow}
      />
    </>
  );
}
export function Prototype() {
  const params = useSearchParams();
  const key = params.get('variant') ?? 'D';
  const variant = variants.includes(key) ? key : 'D';
  const w = useWedding();
  const [view, show] = useState(
    w.rows.find((row) => row.id === params.get('event'))?.id ?? '',
  );
  const [returnTo, setReturnTo] = useState('');
  const row = w.rows.find((r) => r.id === view);
  function open(id: string) {
    startTransition(() => show(id));
    window.scrollTo(0, 0);
  }
  function close() {
    if (params.has('event'))
      history.replaceState(null, '', '?variant=' + variant);
    setReturnTo(row?.id ?? view);
    open('');
  }
  const props = { w, variant, close };
  function pin(id: string) {
    const match = w.countdown.upcoming.find((r) => r.id === id);
    if (id && (!match || match.at <= Date.now())) return;
    w.countdown.pin(id);
    notify(
      match
        ? 'Countdown pinned to ' + match.details.title + '.'
        : 'Countdown cleared.',
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <main
        onClickCapture={() => toast.dismiss(noticeId)}
        className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-5 px-4 pt-5 pb-40 wrap-anywhere sm:px-8 sm:pt-9 [&_button]:scroll-mb-40 [&_input]:scroll-mb-40 [&~[data-slot=toast-region]]:bottom-18">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <Heart className="text-primary size-4" />
            Alya &amp; Dimas
          </span>
          <span className="text-foreground/70">
            Prototype · Refresh to reset
          </span>
        </div>
        <ViewTransition key={view}>
          <div className="flex flex-col gap-5">
            {!view && (
              <Schedule
                rows={w.rows}
                returnTo={returnTo}
                countdown={w.countdown}
                pin={pin}
                open={open}
              />
            )}
            {view === 'new' && (
              <Creation variant={variant} w={w} open={open} close={close} />
            )}
            {view === 'defaults' && <Defaults {...props} />}
            {row && <Editor row={row} {...props} />}
          </div>
        </ViewTransition>
        <Switcher variant={variant} />
      </main>
    </MotionConfig>
  );
}
