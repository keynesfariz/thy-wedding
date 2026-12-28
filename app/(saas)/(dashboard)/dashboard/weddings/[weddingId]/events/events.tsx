'use client';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { FieldSet } from '@/components/ui/field';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { FeatureDisplaySettings } from '@/components/content/feature-display-settings';
import {
  FeatureHeader,
  FeatureVisibilitySwitch,
} from '@/components/content/feature-header';
import { sortOccasions } from '@/lib/events/order';
import type { Tables } from '@/lib/supabase/database.types';
import type { Occasion, Save } from './types';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@ui-sdk/react/tabs';
import { Blocks, Meals } from './sections';
import { Attire, Labels } from './dress';
import { Core } from './core';
import { saveEvents } from './actions';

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
function EventRowActions({
  row,
  isSelected,
  isPinned,
  onSelect,
  onSave,
}: {
  row: Occasion;
  isSelected: boolean;
  isPinned: boolean;
  onSelect: (id: string) => void;
  onSave: Save;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">
        {row.visibility === 'public' ? 'Public' : 'Invite only'}
      </Badge>
      <Button
        size="sm"
        aria-label={row.title}
        variant={isSelected ? 'default' : 'outline'}
        onClick={() => onSelect(row.id)}>
        Edit
      </Button>
      <Button
        size="sm"
        variant="outline"
        onClick={() =>
          onSave({ kind: 'pin', event: isPinned ? undefined : row.id })
        }>
        {isPinned ? 'Clear countdown' : 'Pin countdown'}
      </Button>
      <Button
        size="sm"
        variant="destructive"
        onClick={() => {
          if (confirm('Delete this event, its meals and RSVPs?'))
            onSave({ kind: 'delete', event: row.id });
        }}>
        Delete
      </Button>
    </div>
  );
}

function WeddingCountdownCard({
  weddingId,
  feature,
  owner,
}: {
  weddingId: string;
  feature: Tables<'wedding_features'> | null | undefined;
  owner: boolean;
}) {
  if (!feature) return null;
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <CardTitle className="text-sm font-medium">
            Wedding countdown
          </CardTitle>
          <p className="text-muted-foreground text-xs">
            Show or hide the Wedding-wide countdown synchronized with Hero &amp;
            Branding and Home Order.
          </p>
        </div>
        <FeatureVisibilitySwitch
          weddingId={weddingId}
          item={feature}
          owner={owner}
        />
      </CardHeader>
    </Card>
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
  currentId,
  pinned,
  onSelect,
  onSave,
}: {
  events: Occasion[];
  locale: string;
  zone: string;
  currentId: string | undefined;
  pinned: string | null;
  onSelect: (id: string) => void;
  onSave: Save;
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
              isSelected={currentId === row.id}
              isPinned={pinned === row.id}
              onSelect={onSelect}
              onSave={onSave}
            />
          </li>
        );
      })}
    </ol>
  );
}

export function Events(props: Props) {
  const { events, locale, id, pinned, zone, owner = false } = props;
  const orderedEvents = sortOccasions(events);
  const [selected, select] = useState('');
  const [pending, start] = useTransition();
  const [message, report] = useState('');

  const current = orderedEvents.find((x) => x.id === selected);
  const save: Save = (change) => {
    report('Saving…');
    start(async () => {
      const result = await saveEvents(id, change);
      if (result.error) {
        report(result.error);
        return;
      }

      if (change.kind === 'delete') select('');
      select((prev) => result.created ?? prev);
      report('Saved');
    });
  };
  return (
    <FieldSet disabled={pending} className="min-w-0 gap-5">
      <FeatureHeader
        weddingId={id}
        title="Events"
        description="Events appear in chronological order by start time. Pin the primary countdown and edit venue or meal details."
        feature={props.occasionsFeature ?? null}
        owner={owner}
        actions={
          <>
            <span
              role="status"
              className={
                message
                  ? 'text-muted-foreground text-xs font-medium'
                  : 'sr-only'
              }>
              {message}
            </span>
            <Button size="sm" onClick={() => select('new')}>
              Add event
            </Button>
          </>
        }
      />
      <WeddingCountdownCard
        weddingId={id}
        feature={props.countdownFeature}
        owner={owner}
      />
      <Collapsible>
        <Card className="gap-0 py-0">
          <CardHeader className="flex flex-row items-center justify-between gap-3 px-4 py-3">
            <div>
              <CardTitle className="text-sm font-medium">
                Wedding defaults
              </CardTitle>
              <p className="text-muted-foreground text-xs">
                Shared event labels and default dress code across all events.
              </p>
            </div>
            <CollapsibleTrigger render={<Button size="sm" variant="outline" />}>
              Wedding defaults
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="flex flex-col gap-5 border-t p-4">
              <Labels
                locale={locale}
                save={save}
                initial={props.defaults.occasion_labels}
              />
              <h3 className="text-sm font-medium">Default dress code</h3>
              <Attire
                initial={props.defaults.default_dress_code}
                save={save}
                id={id}
                urls={props.urls}
              />
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
      <div
        className={
          selected ? 'grid gap-4 xl:grid-cols-2 xl:items-start' : 'grid gap-4'
        }>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Schedule</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <EventScheduleList
              events={orderedEvents}
              locale={locale}
              zone={zone}
              currentId={current?.id}
              pinned={pinned}
              onSelect={select}
              onSave={save}
            />
          </CardContent>
        </Card>
        {selected && (
          <EventEditorCard
            key={selected}
            props={props}
            current={current}
            save={save}
          />
        )}
      </div>
      <FeatureDisplaySettings
        item={props.occasionsFeature ?? null}
        media={{ weddingId: id, urls: props.urls }}
      />
    </FieldSet>
  );
}

function EventEditorCard({
  props,
  current,
  save,
}: {
  props: Props;
  current: Occasion | undefined;
  save: Save;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base wrap-anywhere">
          {current ? current.title : 'New event'}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {current ? (
          <Details {...props} save={save} event={current} />
        ) : (
          <Core zone={props.zone} save={save} locale={props.locale} />
        )}
      </CardContent>
    </Card>
  );
}

function Details({
  event,
  save,
  id,
  zone,
  locale,
  urls,
  meals,
}: Props & { event: Occasion; save: Save }) {
  const [tab, setTab] = useState('Core & Venue');
  const panels = {
    'Core & Venue': (
      <Core zone={zone} event={event} save={save} locale={locale} />
    ),
    Rundown: <Blocks kind="rundown_items" event={event} save={save} />,
    Information: <Blocks kind="information_items" event={event} save={save} />,
    'Dress Code': (
      <Attire
        initial={event.dress_code}
        event={event.id}
        save={save}
        id={id}
        urls={urls}
      />
    ),
    'How to Travel': <Blocks kind="travel_blocks" event={event} save={save} />,
    'Meal Options': (
      <Meals
        event={event.id}
        save={save}
        rows={meals.filter((x) => x.occasion_id === event.id)}
      />
    ),
  };
  return (
    <Tabs
      value={tab}
      onValueChange={(v) => setTab(v ?? 'Core & Venue')}
      className="flex flex-col gap-5">
      <TabsList aria-label="Event sections" className="flex flex-wrap gap-2">
        {Object.keys(panels).map((key) => (
          <TabsTab
            value={key}
            key={key}
            className="aria-selected:bg-primary aria-selected:text-primary-foreground border px-3 py-2 text-sm">
            {key}
          </TabsTab>
        ))}
      </TabsList>
      {Object.entries(panels).map(([key, content]) => (
        <TabsPanel
          keepMounted
          className={tab === key ? undefined : 'hidden'}
          key={key}
          value={key}>
          {content}
        </TabsPanel>
      ))}
    </Tabs>
  );
}
