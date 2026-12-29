'use client';

import { useEffect, useState, useTransition, type MouseEvent } from 'react';
import {
  CalendarDays,
  ChevronRight,
  Pin,
  PinOff,
  Plus,
  Settings2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Blocks } from './sections';
import { Meals } from './meals';
import { Rundown } from './rundown';
import { Attire, Labels } from './dress';
import { Core } from './core';
import { saveEvents } from './actions';
import { useCountdownBoundary } from './countdown-clock';
import { TabbedWorkspace, type WorkspaceSection } from './workspace';
import {
  EventGuestListView,
  GuestInformationLinks,
  useEventGuestView,
  type EventGuestRow,
} from './guest-list';
import {
  blankDetails,
  confirmDiscard,
  detailsFromOccasion,
  detailsToPayload,
  formatEventScheduleParts,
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
) => Promise<{ ok: boolean; error?: string; created?: string }>;

type Props = {
  id: string;
  owner?: boolean;
  events: Occasion[];
  meals: Tables<'occasion_meal_options'>[];
  mealCounts?: Record<string, number>;
  zone: string;
  locale: string;
  pinned: string | null;
  defaults: Pick<Tables<'weddings'>, 'default_dress_code' | 'occasion_labels'>;
  urls: Record<string, string>;
  occasionsFeature?: Tables<'wedding_features'> | null;
  countdownFeature?: Tables<'wedding_features'> | null;
  occasionGuests?: Record<string, EventGuestRow[]>;
  smartRsvpEnabled?: boolean;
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

function defaultDressScope(events: Occasion[]): string {
  const ordered = sortOccasions(events);
  if (ordered.length === 0) return 'Default dress code for future events.';
  const inheriting = ordered.filter((e) => e.dress_code === null);
  if (inheriting.length === 0) {
    return 'No events currently inherit this default. Custom event dress codes stay unchanged.';
  }
  const names = inheriting.map((e) => e.title).join(', ');
  return inheriting.length < ordered.length
    ? `Applies to ${names}. Custom event dress codes stay unchanged.`
    : `Applies to ${names}.`;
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
    <div className="flex w-full flex-wrap items-center justify-end gap-2 md:w-auto">
      <PinCountdownAction
        row={row}
        isPinned={isPinned}
        countdownEnabled={countdownEnabled}
        startedCutoff={startedCutoff}
        onCommit={onCommit}
      />
      <Button
        id={`event-edit-${row.id}`}
        size="sm"
        aria-label={'Edit ' + row.title}
        variant="outline"
        onClick={() => onSelect(row.id)}>
        Edit
        <ChevronRight data-icon="inline-end" />
      </Button>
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

function formatRowSchedule(
  row: Occasion,
  locale: string,
  defaultZone: string,
): { date: string; timeRange: string } {
  const { date, range, timeZone } = formatEventScheduleParts(
    row,
    defaultZone,
    locale,
  );
  return {
    date,
    timeRange: [range, timeZone].filter(Boolean).join(' · '),
  };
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
    <ol
      aria-label="Wedding events"
      className="divide-y overflow-clip rounded-xl border">
      {events.map((row) => {
        const effectiveZone = row.timezone || zone;
        const { date, timeRange } = formatRowSchedule(
          row,
          locale,
          effectiveZone,
        );
        return (
          <li
            key={row.id}
            className="flex flex-col gap-3 p-4 md:grid md:grid-cols-12 md:items-center md:gap-5 lg:px-5">
            <div className="flex items-start gap-2 text-sm tabular-nums md:col-span-4 lg:col-span-3">
              <CalendarDays
                aria-hidden="true"
                className="text-muted-foreground mt-0.5 size-4 shrink-0"
              />
              <div className="flex min-w-0 flex-col gap-0.5">
                <time dateTime={row.start_at} className="font-medium">
                  {date}
                </time>
                <span className="text-muted-foreground text-xs">
                  {timeRange}
                </span>
              </div>
            </div>
            <div className="min-w-0 md:col-span-5 lg:col-span-3">
              <p className="font-heading text-base font-semibold wrap-anywhere">
                {row.title}
              </p>
              {row.venue_name && (
                <p className="text-muted-foreground text-sm wrap-anywhere">
                  {row.venue_name}
                </p>
              )}
            </div>
            <div className="md:col-span-3 lg:col-span-2">
              <Badge variant="secondary">
                {visibilityLabel(row.visibility)}
              </Badge>
            </div>
            <div className="md:col-span-12 lg:col-span-4">
              <EventRowActions
                row={row}
                isPinned={pinned === row.id}
                countdownEnabled={countdownEnabled}
                startedCutoff={startedCutoff}
                onSelect={onSelect}
                onCommit={onCommit}
              />
            </div>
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
  returnFocusId,
  onFocusRestored,
  onOpen,
  onCommit,
}: {
  props: Props;
  countdownEnabled: boolean;
  startedCutoff: number;
  returnFocusId: string;
  onFocusRestored: () => void;
  onOpen: (view: string) => void;
  onCommit: Commit;
}) {
  const { id, owner = false, events, pinned, locale, zone } = props;
  const orderedEvents = sortOccasions(events);

  useEffect(() => {
    if (!returnFocusId) return;
    document.getElementById(returnFocusId)?.focus();
    onFocusRestored();
  }, [returnFocusId, onFocusRestored]);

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
              id="general-settings-btn"
              size="sm"
              variant="outline"
              onClick={() => onOpen('settings')}>
              <Settings2 data-icon="inline-start" />
              General Settings
            </Button>
            <Button id="add-event-btn" size="sm" onClick={() => onOpen('new')}>
              <Plus data-icon="inline-start" />
              Add event
            </Button>
          </>
        }
      />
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
        onSave={() => void create()}
      />
    </div>
  );
}

const SECTION_NOTICE_PREFIX: Record<string, string> = {
  rundown_items: 'Rundown saved for',
  information_items: 'Guest Information saved for',
  travel_blocks: 'Travel saved for',
  meal: 'Meal option saved for',
  removeMeal: 'Meal option deleted for',
  order: 'Meal order saved for',
};

function sectionSaveNotice(kind: Change['kind'], title: string) {
  const prefix = SECTION_NOTICE_PREFIX[kind];
  return prefix ? `${prefix} ${title}.` : `${title} saved.`;
}

function useEventDrafts(event: Occasion, zone: string, onCommit: Commit) {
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

  const pendingNames = [
    ...(detailsDirty ? ['Details & Venue'] : []),
    ...(dressDirty ? ['Dress Code'] : []),
  ];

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

  return {
    detailsDraft,
    setDetailsDraft,
    detailsDirty,
    saveDetails,
    dressDraft,
    savedDress,
    setDressDraft,
    dressDirty,
    dressInvalid,
    saveDress,
    pendingNames,
  };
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
  const {
    id,
    zone,
    locale,
    urls,
    meals,
    mealCounts = {},
    pinned,
    defaults,
    occasionGuests = {},
    smartRsvpEnabled = true,
  } = props;
  const [activeTab, setActiveTab] = useState('details');
  const guestView = useEventGuestView(setActiveTab);
  const drafts = useEventDrafts(event, zone, onCommit);
  const weddingDefaults = normalizeDress(defaults.default_dress_code);

  function leave() {
    if (confirmDiscard(drafts.pendingNames)) onClose();
  }

  const saveSection = (change: Change) => {
    void onCommit(change, sectionSaveNotice(change.kind, event.title));
  };

  const sections: WorkspaceSection[] = [
    {
      id: 'details',
      name: 'Details & Venue',
      dirty: drafts.detailsDirty,
      keepMounted: true,
      body: (
        <Core
          zone={zone}
          locale={locale}
          draft={drafts.detailsDraft}
          onChange={drafts.setDetailsDraft}
          dirty={drafts.detailsDirty}
          onSave={() => void drafts.saveDetails()}
        />
      ),
    },
    {
      id: 'rundown',
      name: 'Rundown',
      body: <Rundown weddingId={id} event={event} />,
    },
    {
      id: 'information',
      name: 'Guest Information',
      body: (
        <Blocks
          kind="information_items"
          event={event}
          save={saveSection}
          guestLinks={
            <GuestInformationLinks
              weddingId={id}
              occasionId={event.id}
              onOpenGuestList={guestView.openGuestList}
            />
          }
        />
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
          weddingId={id}
          eventId={event.id}
          eventTitle={event.title}
          rows={meals.filter((x) => x.occasion_id === event.id)}
          selectionCounts={mealCounts}
          onCommit={onCommit}
        />
      ),
    },
    {
      id: 'dress',
      name: 'Dress Code',
      dirty: drafts.dressDirty,
      keepMounted: true,
      body: (
        <Attire
          draft={drafts.dressDraft}
          saved={drafts.savedDress}
          defaults={weddingDefaults}
          onChange={drafts.setDressDraft}
          dirty={drafts.dressDirty}
          onSave={() => void drafts.saveDress()}
          event={event.id}
          scope={`${event.title} only`}
          id={id}
          urls={urls}
          invalid={drafts.dressInvalid}
        />
      ),
    },
  ];

  const isPinned =
    countdownEnabled &&
    pinned === event.id &&
    isFutureStart(event.start_at, startedCutoff);
  const subtitle = formatEventSubtitle(event, zone, locale, isPinned);

  return (
    <>
      {guestView.open && (
        <EventGuestListView
          weddingId={id}
          eventId={event.id}
          eventTitle={event.title}
          subtitle={subtitle}
          guests={occasionGuests[event.id] ?? []}
          smartRsvpEnabled={smartRsvpEnabled}
          onLeaveEvents={leave}
          onReturnDetails={() => guestView.closeGuestList(false)}
          onReturnInformation={() => guestView.closeGuestList(true)}
        />
      )}
      <div hidden={guestView.open} className="flex min-w-0 flex-col gap-5">
        <TabbedWorkspace
          parents={[
            {
              label: 'Events',
              href: '#events',
              onClick: breadcrumbClick(leave),
            },
          ]}
          currentLabel={event.title}
          title={event.title}
          badge={visibilityLabel(event.visibility)}
          subtitle={subtitle}
          sections={sections}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          tabListLabel="Event sections"
        />
      </div>
    </>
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
          scope={defaultDressScope(props.events)}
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
  const [returnFocusId, setReturnFocusId] = useState('');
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
          resolve({ ok: false, error: result.error });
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
          returnFocusId={returnFocusId}
          onFocusRestored={() => setReturnFocusId('')}
          onOpen={setView}
          onCommit={commit}
        />
      )}
      {view === 'new' && (
        <NewEventView
          zone={zone}
          locale={locale}
          onCommit={commit}
          onClose={() => {
            setReturnFocusId('add-event-btn');
            setView('');
          }}
        />
      )}
      {view === 'settings' && (
        <GeneralSettingsView
          props={props}
          countdownEnabled={countdownEnabled}
          onCountdownEnabledChange={setCountdownEnabled}
          onCommit={commit}
          onClose={() => {
            setReturnFocusId('general-settings-btn');
            setView('');
          }}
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
          onClose={() => {
            setReturnFocusId(`event-edit-${current.id}`);
            setView('');
          }}
        />
      )}
    </FieldSet>
  );
}
