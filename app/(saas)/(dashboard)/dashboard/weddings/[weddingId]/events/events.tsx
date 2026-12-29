'use client';

import { useState, useTransition, type MouseEvent } from 'react';
import { ChevronRight, Pin, PinOff, Plus, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { PageHeader } from '@/components/saas-page-header';
import { ShellBreadcrumb } from '@/components/saas-shell-nav';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import {
  FeatureHeader,
  FeatureVisibilitySwitch,
} from '@/components/content/feature-header';
import { isFutureStart } from '@/lib/events/countdown';
import { sortOccasions } from '@/lib/events/order';
import { toast } from '@/components/ui/toast';
import { dress, labels as labelsSchema, type Dress } from '@/lib/events/schema';
import type { EventLabelsDraft } from '@/lib/events/labels';
import type { Tables } from '@/lib/supabase/database.types';
import type { Change, Occasion } from './types';
import { Blocks, Meals } from './sections';
import { Attire, Labels } from './dress';
import { Core } from './core';
import { saveEvents } from './actions';
import { useCountdownBoundary } from './countdown-clock';
import { TabbedWorkspace, type WorkspaceSection } from './workspace';
import {
  blankDetails,
  confirmDiscard,
  detailsFromOccasion,
  detailsToPayload,
  formatEventSubtitle,
  isDetailsDirty,
  isDressDirty,
  isLabelsDirty,
  normalizeDress,
  normalizeLabels,
  visibilityLabel,
  type DetailsDraft,
} from './drafts';

const NOTICE_ID = 'event-editor';

type Commit = (
  change: Change,
  notice: string,
) => Promise<{ ok: boolean; created?: string }>;

type Props = {
  id: string;
  owner?: boolean;
  events: Occasion[];
  meals: Tables<'occasion_meal_options'>[];
  zone: string;
  locale: string;
  pinned: string | null;
  defaults: Pick<Tables<'weddings'>, 'default_dress_code' | 'occasion_labels'>;
  urls: Record<string, string>;
  occasionsFeature?: Tables<'wedding_features'> | null;
  countdownFeature?: Tables<'wedding_features'> | null;
};

function breadcrumbClick(action: () => void) {
  return (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    action();
  };
}

function PinCountdownAction({
  row,
  isPinned,
  countdownEnabled,
  startedCutoff,
  onCommit,
}: {
  row: Occasion;
  isPinned: boolean;
  countdownEnabled: boolean;
  startedCutoff: number;
  onCommit: Commit;
}) {
  if (!countdownEnabled) return null;
  if (!isFutureStart(row.start_at, startedCutoff)) {
    return (
      <Button
        size="sm"
        variant="ghost"
        disabled
        aria-label={'Pin countdown for ' + row.title}>
        Already started
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      variant={isPinned ? 'secondary' : 'outline'}
      aria-pressed={isPinned}
      aria-label={
        (isPinned ? 'Clear countdown for ' : 'Pin countdown for ') + row.title
      }
      onClick={() =>
        void onCommit(
          { kind: 'pin', event: isPinned ? undefined : row.id },
          isPinned ? 'Countdown cleared.' : `Countdown pinned to ${row.title}.`,
        )
      }>
      {isPinned ? (
        <PinOff data-icon="inline-start" />
      ) : (
        <Pin data-icon="inline-start" />
      )}
      {isPinned ? 'Clear countdown' : 'Pin countdown'}
    </Button>
  );
}

function EventRowActions({
  row,
  isPinned,
  countdownEnabled,
  startedCutoff,
  onSelect,
  onCommit,
}: {
  row: Occasion;
  isPinned: boolean;
  countdownEnabled: boolean;
  startedCutoff: number;
  onSelect: (id: string) => void;
  onCommit: Commit;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">{visibilityLabel(row.visibility)}</Badge>
      <Button
        size="sm"
        aria-label={'Edit ' + row.title}
        variant="outline"
        onClick={() => onSelect(row.id)}>
        Edit
        <ChevronRight data-icon="inline-end" />
      </Button>
      <PinCountdownAction
        row={row}
        isPinned={isPinned}
        countdownEnabled={countdownEnabled}
        startedCutoff={startedCutoff}
        onCommit={onCommit}
      />
      <Button
        size="sm"
        variant="destructive"
        onClick={() => {
          if (confirm('Delete this event, its meals and RSVPs?')) {
            void onCommit(
              { kind: 'delete', event: row.id },
              `${row.title} deleted.`,
            );
          }
        }}>
        Delete
      </Button>
    </div>
  );
}

function formatEventStart(
  startAt: string,
  locale: string,
  timeZone: string,
): string {
  const instant = new Date(startAt);
  if (Number.isNaN(instant.getTime())) return timeZone;
  const formatted = new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone,
  }).format(instant);
  return `${formatted} · ${timeZone}`;
}

function EventScheduleList({
  events,
  locale,
  zone,
  pinned,
  countdownEnabled,
  startedCutoff,
  onSelect,
  onCommit,
}: {
  events: Occasion[];
  locale: string;
  zone: string;
  pinned: string | null;
  countdownEnabled: boolean;
  startedCutoff: number;
  onSelect: (id: string) => void;
  onCommit: Commit;
}) {
  if (events.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        No events yet. Add your first event to start the schedule.
      </p>
    );
  }
  return (
    <ol aria-label="Wedding events" className="flex flex-col gap-2">
      {events.map((row) => {
        const effectiveZone = row.timezone || zone;
        return (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-3 border p-3">
            <div className="min-w-0 flex-1">
              <p className="font-medium wrap-anywhere">{row.title}</p>
              <p className="text-muted-foreground text-xs">
                <time dateTime={row.start_at}>
                  {formatEventStart(row.start_at, locale, effectiveZone)}
                </time>
              </p>
            </div>
            <EventRowActions
              row={row}
              isPinned={pinned === row.id}
              countdownEnabled={countdownEnabled}
              startedCutoff={startedCutoff}
              onSelect={onSelect}
              onCommit={onCommit}
            />
          </li>
        );
      })}
    </ol>
  );
}

function ScheduleView({
  props,
  countdownEnabled,
  startedCutoff,
  onOpen,
  onCommit,
}: {
  props: Props;
  countdownEnabled: boolean;
  startedCutoff: number;
  onOpen: (view: string) => void;
  onCommit: Commit;
}) {
  const { id, owner = false, events, pinned, locale, zone } = props;
  const orderedEvents = sortOccasions(events);
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <FeatureHeader
        weddingId={id}
        title="Events"
        description={
          countdownEnabled
            ? 'Events appear in chronological order by start time. Pin an upcoming countdown or open General Settings for Wedding-wide defaults.'
            : 'Countdown hidden. Turn it on in General Settings.'
        }
        feature={props.occasionsFeature ?? null}
        owner={owner}
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => onOpen('settings')}>
              <Settings2 data-icon="inline-start" />
              General Settings
            </Button>
            <Button size="sm" onClick={() => onOpen('new')}>
              <Plus data-icon="inline-start" />
              Add event
            </Button>
          </>
        }
      />
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Schedule</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <EventScheduleList
            events={orderedEvents}
            locale={locale}
            zone={zone}
            pinned={pinned}
            countdownEnabled={countdownEnabled}
            startedCutoff={startedCutoff}
            onSelect={onOpen}
            onCommit={onCommit}
          />
        </CardContent>
      </Card>
      <FeatureDisplaySettings
        item={props.occasionsFeature ?? null}
        media={{ weddingId: id, urls: props.urls }}
      />
    </div>
  );
}

function NewEventView({
  zone,
  locale,
  onCommit,
  onClose,
}: {
  zone: string;
  locale: string;
  onCommit: Commit;
  onClose: () => void;
}) {
  const [initial] = useState<DetailsDraft>(() => blankDetails());
  const [draft, setDraft] = useState<DetailsDraft>(() => blankDetails());
  const dirty = isDetailsDirty(draft, initial);

  function leave() {
    if (!dirty || confirm('Discard this new event?')) onClose();
  }

  async function create() {
    await onCommit(
      { kind: 'create', value: detailsToPayload(draft) },
      `${draft.title.trim() || 'Event'} created.`,
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <ShellBreadcrumb
        parents={[
          { label: 'Events', href: '#events', onClick: breadcrumbClick(leave) },
        ]}
        currentLabel="New event"
      />
      <PageHeader
        title="New event"
        badge={
          <span
            role="status"
            className="text-primary ml-auto w-16 text-right text-xs font-medium">
            {dirty && 'Unsaved'}
          </span>
        }
        description="Create the event to add a Rundown, dress code and guest details."
      />
      <Core
        zone={zone}
        locale={locale}
        draft={draft}
        onChange={setDraft}
        dirty={dirty}
        isNew
        submitLabel="Save event"
        onSave={() => void create()}
      />
    </div>
  );
}

function EventEditorView({
  props,
  event,
  countdownEnabled,
  startedCutoff,
  onCommit,
  onClose,
}: {
  props: Props;
  event: Occasion;
  countdownEnabled: boolean;
  startedCutoff: number;
  onCommit: Commit;
  onClose: () => void;
}) {
  const { id, zone, locale, urls, meals, pinned, defaults } = props;
  const [activeTab, setActiveTab] = useState('details');

  const [savedDetails, setSavedDetails] = useState<DetailsDraft>(() =>
    detailsFromOccasion(event, zone),
  );
  const [detailsDraft, setDetailsDraft] = useState<DetailsDraft>(() =>
    detailsFromOccasion(event, zone),
  );

  const dressInvalid =
    event.dress_code !== null && !dress.safeParse(event.dress_code).success;
  const [savedDress, setSavedDress] = useState<Dress | null>(() =>
    normalizeDress(event.dress_code),
  );
  const [dressDraft, setDressDraft] = useState<Dress | null>(() =>
    normalizeDress(event.dress_code),
  );

  const detailsDirty = isDetailsDirty(detailsDraft, savedDetails);
  const dressDirty = !dressInvalid && isDressDirty(dressDraft, savedDress);
  const weddingDefaults = normalizeDress(defaults.default_dress_code);

  const pendingNames = [
    ...(detailsDirty ? ['Details & Venue'] : []),
    ...(dressDirty ? ['Dress Code'] : []),
  ];

  function leave() {
    if (confirmDiscard(pendingNames)) onClose();
  }

  async function saveDetails() {
    const res = await onCommit(
      {
        kind: 'core',
        event: event.id,
        value: detailsToPayload(detailsDraft),
      },
      `${detailsDraft.title.trim() || event.title} saved.`,
    );
    if (res.ok) setSavedDetails(detailsDraft);
  }

  async function saveDress() {
    const notice = dressDraft
      ? `${event.title} dress code saved.`
      : `${event.title} now uses the default dress code.`;
    const res = await onCommit(
      { kind: 'dress', event: event.id, value: dressDraft },
      notice,
    );
    if (res.ok) setSavedDress(dressDraft);
  }

  const saveSection = (change: Change) => {
    const names: Record<string, string> = {
      rundown_items: `Rundown saved for ${event.title}.`,
      information_items: `Guest Information saved for ${event.title}.`,
      travel_blocks: `Travel saved for ${event.title}.`,
      meal: `Meal option saved for ${event.title}.`,
      removeMeal: `Meal option deleted for ${event.title}.`,
      order: `Meal order saved for ${event.title}.`,
    };
    void onCommit(change, names[change.kind] ?? `${event.title} saved.`);
  };

  const sections: WorkspaceSection[] = [
    {
      id: 'details',
      name: 'Details & Venue',
      dirty: detailsDirty,
      keepMounted: true,
      body: (
        <Core
          zone={zone}
          locale={locale}
          draft={detailsDraft}
          onChange={setDetailsDraft}
          dirty={detailsDirty}
          onSave={() => void saveDetails()}
        />
      ),
    },
    {
      id: 'rundown',
      name: 'Rundown',
      body: <Blocks kind="rundown_items" event={event} save={saveSection} />,
    },
    {
      id: 'information',
      name: 'Guest Information',
      body: (
        <Blocks kind="information_items" event={event} save={saveSection} />
      ),
    },
    {
      id: 'travel',
      name: 'Travel',
      body: <Blocks kind="travel_blocks" event={event} save={saveSection} />,
    },
    {
      id: 'meals',
      name: 'Meal Options',
      body: (
        <Meals
          event={event.id}
          save={saveSection}
          rows={meals.filter((x) => x.occasion_id === event.id)}
        />
      ),
    },
    {
      id: 'dress',
      name: 'Dress Code',
      dirty: dressDirty,
      keepMounted: true,
      body: (
        <Attire
          draft={dressDraft}
          saved={savedDress}
          defaults={weddingDefaults}
          onChange={setDressDraft}
          dirty={dressDirty}
          onSave={() => void saveDress()}
          event={event.id}
          id={id}
          urls={urls}
          invalid={dressInvalid}
        />
      ),
    },
  ];

  const isPinned =
    countdownEnabled &&
    pinned === event.id &&
    isFutureStart(event.start_at, startedCutoff);

  return (
    <TabbedWorkspace
      parents={[
        { label: 'Events', href: '#events', onClick: breadcrumbClick(leave) },
      ]}
      currentLabel={event.title}
      title={event.title}
      badge={visibilityLabel(event.visibility)}
      subtitle={formatEventSubtitle(event, zone, locale, isPinned)}
      sections={sections}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabListLabel="Event sections"
    />
  );
}

function GeneralSettingsView({
  props,
  countdownEnabled,
  onCountdownEnabledChange,
  onCommit,
  onClose,
}: {
  props: Props;
  countdownEnabled: boolean;
  onCountdownEnabledChange: (enabled: boolean) => void;
  onCommit: Commit;
  onClose: () => void;
}) {
  const { id, locale, defaults, urls, owner = false, countdownFeature } = props;
  const [activeTab, setActiveTab] = useState('labels');

  const labelsInvalid = !labelsSchema.safeParse(defaults.occasion_labels)
    .success;
  const [savedLabels, setSavedLabels] = useState<EventLabelsDraft>(() =>
    normalizeLabels(defaults.occasion_labels),
  );
  const [labelsDraft, setLabelsDraft] = useState<EventLabelsDraft>(() =>
    normalizeLabels(defaults.occasion_labels),
  );

  const dressInvalid =
    defaults.default_dress_code !== null &&
    !dress.safeParse(defaults.default_dress_code).success;
  const initialDress = normalizeDress(defaults.default_dress_code) ?? {
    title: '',
    summary: '',
    color_palette: [],
  };
  const [savedDress, setSavedDress] = useState<Dress | null>(
    () => initialDress,
  );
  const [dressDraft, setDressDraft] = useState<Dress | null>(
    () => initialDress,
  );

  const labelsDirty = !labelsInvalid && isLabelsDirty(labelsDraft, savedLabels);
  const dressDirty = !dressInvalid && isDressDirty(dressDraft, savedDress);

  const pendingNames = [
    ...(labelsDirty ? ['Event labels'] : []),
    ...(dressDirty ? ['Default dress code'] : []),
  ];

  function leave() {
    if (confirmDiscard(pendingNames)) onClose();
  }

  async function saveLabels() {
    const res = await onCommit(
      { kind: 'labels', value: labelsDraft },
      'Labels saved for all events.',
    );
    if (res.ok) setSavedLabels(normalizeLabels(labelsDraft));
  }

  async function saveDefaultDress() {
    const res = await onCommit(
      { kind: 'dress', value: dressDraft },
      'Default dress code saved.',
    );
    if (res.ok) setSavedDress(dressDraft);
  }

  const sections: WorkspaceSection[] = [
    {
      id: 'labels',
      name: 'Event labels',
      dirty: labelsDirty,
      keepMounted: true,
      body: (
        <Labels
          value={labelsDraft}
          onChange={setLabelsDraft}
          dirty={labelsDirty}
          onSave={() => void saveLabels()}
          locale={locale}
          invalid={labelsInvalid}
        />
      ),
    },
    {
      id: 'dress',
      name: 'Default dress code',
      dirty: dressDirty,
      keepMounted: true,
      body: (
        <Attire
          draft={dressDraft}
          saved={savedDress}
          onChange={setDressDraft}
          dirty={dressDirty}
          onSave={() => void saveDefaultDress()}
          id={id}
          urls={urls}
          invalid={dressInvalid}
        />
      ),
    },
    {
      id: 'countdown',
      name: 'Countdown',
      body: countdownFeature ? (
        <Card className="gap-0 py-0">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-sm font-medium">
                Wedding countdown
              </CardTitle>
              <p className="text-muted-foreground text-xs">
                {countdownEnabled
                  ? 'Guests see the pinned event or the next event visible to them. When an event starts, the countdown moves to the next one or disappears if none remain.'
                  : 'The countdown is hidden for everyone. Your pin stays in place until the event starts.'}
              </p>
            </div>
            <FeatureVisibilitySwitch
              weddingId={id}
              item={{ ...countdownFeature, enabled: countdownEnabled }}
              owner={owner}
              onEnabledChange={onCountdownEnabledChange}
              onResult={(result) => {
                if (result.ok) {
                  toast.success(
                    result.enabled
                      ? 'Countdown shown on your wedding.'
                      : 'Countdown hidden for everyone.',
                    { id: NOTICE_ID, duration: 3000 },
                  );
                } else {
                  toast.error(
                    result.error ??
                      'Unable to update visibility. Please try again.',
                    { id: NOTICE_ID },
                  );
                }
              }}
            />
          </CardHeader>
        </Card>
      ) : (
        <p className="text-muted-foreground text-sm">
          Countdown settings are unavailable for this Wedding.
        </p>
      ),
    },
  ];

  return (
    <TabbedWorkspace
      parents={[
        { label: 'Events', href: '#events', onClick: breadcrumbClick(leave) },
      ]}
      currentLabel="General Settings"
      title="General Settings"
      badge="Wedding-wide"
      subtitle="Manage event labels, the default dress code and the countdown for this wedding."
      sections={sections}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      tabListLabel="General Settings sections"
    />
  );
}

export function Events(props: Props) {
  const { events, id, zone, locale, countdownFeature } = props;
  const [view, setView] = useState('');
  const [pending, start] = useTransition();
  const propCountdownEnabled = countdownFeature?.enabled ?? true;
  const [countdownEnabled, setCountdownEnabled] =
    useState(propCountdownEnabled);
  const [syncedCountdownEnabled, setSyncedCountdownEnabled] =
    useState(propCountdownEnabled);
  if (propCountdownEnabled !== syncedCountdownEnabled) {
    setSyncedCountdownEnabled(propCountdownEnabled);
    setCountdownEnabled(propCountdownEnabled);
  }
  const startedCutoff = useCountdownBoundary(events);

  const current = events.find((x) => x.id === view);

  const commit: Commit = (change, notice) =>
    new Promise((resolve) => {
      start(async () => {
        const result = await saveEvents(id, change);
        if (result.error) {
          toast.error(result.error, { id: NOTICE_ID });
          resolve({ ok: false });
          return;
        }
        if (change.kind === 'delete') setView('');
        if (result.created) setView(result.created);
        toast.success(notice, { id: NOTICE_ID, duration: 3000 });
        resolve({ ok: true, created: result.created });
      });
    });

  return (
    <FieldSet
      disabled={pending}
      onClickCapture={() => toast.dismiss(NOTICE_ID)}
      className="min-w-0 gap-5">
      {!view && (
        <ScheduleView
          props={props}
          countdownEnabled={countdownEnabled}
          startedCutoff={startedCutoff}
          onOpen={setView}
          onCommit={commit}
        />
      )}
      {view === 'new' && (
        <NewEventView
          zone={zone}
          locale={locale}
          onCommit={commit}
          onClose={() => setView('')}
        />
      )}
      {view === 'settings' && (
        <GeneralSettingsView
          props={props}
          countdownEnabled={countdownEnabled}
          onCountdownEnabledChange={setCountdownEnabled}
          onCommit={commit}
          onClose={() => setView('')}
        />
      )}
      {current && (
        <EventEditorView
          key={current.id}
          props={props}
          event={current}
          countdownEnabled={countdownEnabled}
          startedCutoff={startedCutoff}
          onCommit={commit}
          onClose={() => setView('')}
        />
      )}
    </FieldSet>
  );
}
