'use client';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { ReorderList } from '@/components/reorder-list';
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
  events: Occasion[];
  meals: Tables<'occasion_meal_options'>[];
  zone: string;
  locale: string;
  pinned: string | null;
  defaults: Pick<Tables<'weddings'>, 'default_dress_code' | 'occasion_labels'>;
  urls: Record<string, string>;
};
export function Events(props: Props) {
  const { events, zone, locale, id, pinned } = props;
  const [selected, select] = useState('');
  const [pending, start] = useTransition();
  const [message, report] = useState('');

  const current = events.find((x) => x.id === selected);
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
    <fieldset disabled={pending} className="flex min-w-0 flex-col gap-6">
      <h1 className="font-heading text-3xl">Events</h1>
      <Collapsible>
        <Card>
          <CardHeader>
            <CardTitle>
              <CollapsibleTrigger render={<Button variant="outline" />}>
                Wedding defaults
              </CollapsibleTrigger>
            </CardTitle>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="flex flex-col gap-6">
              <Labels
                locale={locale}
                save={save}
                initial={props.defaults.occasion_labels}
              />
              <h3>Default dress code</h3>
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
      <Card>
        <CardHeader>
          <CardTitle>Schedule</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <ReorderList
            title="Wedding events"
            items={events}
            label={(row) => row.title}
            onChange={(rows) =>
              save({ kind: 'order', ids: rows.map((r) => r.id) })
            }>
            {(row) => (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary">
                  {row.visibility === 'public' ? 'Public' : 'Invite only'}
                </Badge>
                <Button
                  aria-label={row.title}
                  variant={current === row ? 'default' : 'outline'}
                  onClick={() => select(row.id)}>
                  Edit
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    save({
                      kind: 'pin',
                      event: pinned === row.id ? undefined : row.id,
                    })
                  }>
                  {pinned === row.id ? 'Clear countdown' : 'Pin countdown'}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (confirm('Delete this event, its meals and RSVPs?'))
                      save({ kind: 'delete', event: row.id });
                  }}>
                  Delete
                </Button>
              </div>
            )}
          </ReorderList>
          <Button variant="outline" onClick={() => select('new')}>
            Add event
          </Button>
        </CardContent>
      </Card>
      {selected && (
        <Card key={selected}>
          <CardHeader>
            <CardTitle className="wrap-anywhere">
              {current ? current.title : 'New event'}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {current ? (
              <Details {...props} save={save} event={current} />
            ) : (
              <Core zone={zone} save={save} locale={locale} />
            )}
          </CardContent>
        </Card>
      )}
      <span role="status">{message}</span>
    </fieldset>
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
