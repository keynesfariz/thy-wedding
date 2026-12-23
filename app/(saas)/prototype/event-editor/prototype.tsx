'use client';
// Throwaway Event editor comparison at /prototype/event-editor?variant=A, B, C or D.
import { startTransition, useState, ViewTransition } from 'react';
import { useSearchParams } from 'next/navigation';
import { MotionConfig } from 'motion/react';
import { ArrowLeft, Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/saas-page-header';
import { Badge } from '@/components/ui/badge';
import { Attire, LabelEditor } from './attire';
import { Entries } from './collection';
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
import { Schedule } from './schedule';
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

function useWedding() {
  const [rows, set] = useState(examples);
  const [pinned, pin] = useState('event-2');
  const [defaults, saveDress] = useState(shared);
  const [labels, saveLabels] = useState<Partial<Labels>>({
    venue: 'Tempat acara',
  });
  const [photos, store] = useState(library);
  const [message, report] = useState('');
  function add(name: string, url: string) {
    store({ ...photos, [name]: url });
  }
  function update(row: Occasion, notice: string) {
    set(rows.map((item) => (item.id === row.id ? row : item)));
    report(notice);
  }
  function insert(row: Occasion) {
    set([...rows, row]);
    report(row.details.title + ' created.');
  }
  return {
    rows: chronological(rows),
    insert,
    update,
    pinned,
    pin,
    defaults,
    saveDress,
    labels,
    saveLabels,
    assets: { photos, add },
    message,
    report,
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
  global,
}: Screen & {
  sections: Section[];
  title: string;
  subtitle: string;
  global?: boolean;
}) {
  const [current, select] = useState(0);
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
      <Button variant="ghost" className="w-fit" onClick={leave}>
        <ArrowLeft data-icon="inline-start" />
        Events
      </Button>
      <PageHeader
        title={title}
        badge={
          <Badge variant="secondary">
            {global ? 'Wedding-wide' : 'This event'}
          </Badge>
        }
        description={subtitle}
      />
      {pending.length > 0 && (
        <p className="text-primary text-sm">Unsaved · {pending.join(', ')}</p>
      )}
      <div className="border-t pt-5">
        {variant === 'D' ? (
          <Tabbed {...nav} />
        ) : variant === 'B' ? (
          <Overview
            {...nav}
            overview={overview}
            back={() => {
              show(true);
              window.scrollTo(0, 0);
            }}
          />
        ) : variant === 'C' ? (
          <OnePage {...nav} />
        ) : (
          <SectionMenu {...nav} />
        )}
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
          (draft ? ' dress code saved.' : ' now uses Wedding defaults.'),
      );
    else if (draft) {
      w.saveDress(draft);
      w.report('Wedding dress code saved. Custom dress codes stayed the same.');
    }
  }
  return {
    name: row ? 'Dress Code' : 'Default dress code',
    summary: draft?.title ?? 'Wedding default · ' + w.defaults.title,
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
    w.report('Labels saved for all events.');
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
  ];
  return (
    <Workspace
      {...props}
      global
      title="Wedding defaults"
      subtitle="Save labels and dress code separately. Custom dress codes stay as they are."
      sections={sections}
    />
  );
}
function Editor({ row, ...props }: Screen & { row: Occasion }) {
  const { w } = props;
  const d = row.details;
  const [value, change] = useState(d);
  const [draft, set] = useState(row.dress);
  const position = w.rows.findIndex((r) => r.id === row.id) + 1;
  const info = [position + ' of ' + w.rows.length, day(d.date), hours(d)];
  if (w.pinned === row.id) info.push('Countdown pinned');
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
            window.scrollTo(0, 0);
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
      subtitle={info.join(' · ')}
      sections={sections}
    />
  );
}
function Creation({
  w,
  open,
  close,
}: {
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
      <Button
        variant="ghost"
        className="w-fit"
        onClick={() => {
          if (d === blank || confirm('Discard this new event?')) close();
        }}>
        <ArrowLeft data-icon="inline-start" />
        Events
      </Button>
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
  const key = useSearchParams().get('variant') ?? 'D';
  const variant = variants.includes(key) ? key : 'D';
  const w = useWedding();
  const [view, show] = useState('');
  const [selected, select] = useState('');
  const row = w.rows.find((r) => r.id === view);
  function open(id: string) {
    w.report('');
    startTransition(() => show(id));
    window.scrollTo(0, 0);
  }
  function close() {
    const active = row?.id ?? selected;
    select(active);
    open('');
  }
  const props = { w, variant, close };
  function pin(id: string) {
    w.pin(id);
    const match = w.rows.find((r) => r.id === id);
    w.report(
      match
        ? 'Countdown pinned to ' + match.details.title + '.'
        : 'Countdown cleared.',
    );
  }
  return (
    <MotionConfig reducedMotion="user">
      <main className="mx-auto flex min-h-dvh max-w-5xl flex-col gap-5 px-4 pt-5 pb-28 wrap-anywhere sm:px-8 sm:pt-9 [&_button]:scroll-mb-24 [&_input]:scroll-mb-24">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4 text-sm">
          <span className="flex items-center gap-2 font-medium">
            <Heart className="text-primary size-4" />
            Alya &amp; Dimas
          </span>
          <span className="text-foreground/70">
            Prototype · Refresh to reset
          </span>
        </div>
        <div
          role="status"
          className="bg-muted rounded-lg p-3 text-sm empty:hidden">
          {w.message}
        </div>
        <ViewTransition key={view}>
          <div
            className="flex flex-col gap-5"
            onChangeCapture={() => w.report('')}>
            {!view && (
              <Schedule
                rows={w.rows}
                selected={selected}
                pinned={w.pinned}
                pin={pin}
                open={open}
              />
            )}
            {view === 'new' && <Creation w={w} open={open} close={close} />}
            {view === 'defaults' && <Defaults {...props} />}
            {row && <Editor row={row} {...props} />}
          </div>
        </ViewTransition>
        <Switcher variant={variant} />
      </main>
    </MotionConfig>
  );
}
