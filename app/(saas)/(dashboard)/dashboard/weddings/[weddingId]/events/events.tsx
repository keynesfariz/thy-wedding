'use client';

import { useState, useTransition, type MouseEvent } from 'react';
import { ChevronRight, Plus, Settings2 } from 'lucide-react';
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

function EventRowActions({
  row,
  isPinned,
  onSelect,
  onCommit,
}: {
  row: Occasion;
  isPinned: boolean;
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
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          void onCommit(
            { kind: 'pin', event: isPinned ? undefined : row.id },
            isPinned
              ? 'Countdown cleared.'
              : `Countdown pinned to ${row.title}.`,
          )
        }>
        {isPinned ? 'Clear countdown' : 'Pin countdown'}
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
  onSelect,
  onCommit,
}: {
  events: Occasion[];
  locale: string;
  zone: string;
  pinned: string | null;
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
  onOpen,
  onCommit,
}: {
  props: Props;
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
        description="Events appear in chronological order by start time. Pin an upcoming countdown or open General Settings for Wedding-wide defaults."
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
  onCommit,
  onClose,
}: {
  props: Props;
  event: Occasion;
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
    countdownFeature,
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
          id={id}
          urls={urls}
          invalid={drafts.dressInvalid}
        />
      ),
    },
  ];

  const isPinned = pinned === event.id && (countdownFeature?.enabled ?? true);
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
  onCommit,
  onClose,
}: {
  props: Props;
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
            <div className="min-w-0">
              <CardTitle className="text-sm font-medium">
                Wedding countdown
              </CardTitle>
              <p className="text-muted-foreground text-xs">
                Show or hide the Wedding-wide countdown synchronized with Hero
                &amp; Branding and Home Order.
              </p>
            </div>
            <FeatureVisibilitySwitch
              weddingId={id}
              item={countdownFeature}
              owner={owner}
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
  const { events, id, zone, locale } = props;
  const [view, setView] = useState('');
  const [pending, start] = useTransition();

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
        <ScheduleView props={props} onOpen={setView} onCommit={commit} />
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
          onCommit={commit}
          onClose={() => setView('')}
        />
      )}
      {current && (
        <EventEditorView
          key={current.id}
          props={props}
          event={current}
          onCommit={commit}
          onClose={() => setView('')}
        />
      )}
    </FieldSet>
  );
}
