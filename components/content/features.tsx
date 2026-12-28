'use client';

import { useState } from 'react';
import type { Tables } from '@/lib/supabase/database.types';
import { saveContent } from '@/lib/content/actions';
import { FEATURE_NAMES } from '@/lib/content/feature-meta';
import { ReorderList } from '@/components/reorder-list';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { FeatureDisplayForm } from './feature-display-settings';
import { FeatureVisibilitySwitch } from './feature-header';
import { Save, type Media } from './fields';

type Feature = Tables<'wedding_features'>;
type Context = { media: Media; owner: boolean };

const HERO_PRESENTATION_KEYS = [
  'opening_cover',
  'hero',
  'countdown',
  'footer',
] as const;

export function HeroPresentationCard({
  items,
  media,
  owner,
}: Context & { items: Feature[] }) {
  const ordered = HERO_PRESENTATION_KEYS.flatMap((key) =>
    items.filter((row) => row.feature_key === key),
  );
  if (!ordered.length) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Opening cover, countdown &amp; footer</CardTitle>
        <CardDescription>
          Control visibility and display copy for the opening cover, hero,
          countdown presentation, and footer.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {ordered.map((item) => {
          const name = FEATURE_NAMES[item.feature_key] ?? item.feature_key;
          return (
            <div
              className="flex flex-col gap-3 border p-3"
              key={item.feature_key}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong>{name}</strong>
                <FeatureVisibilitySwitch
                  weddingId={media.weddingId}
                  item={item}
                  owner={owner}
                  showStatusBadge
                />
              </div>
              <Collapsible>
                <CollapsibleTrigger
                  render={
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-auto min-h-9 max-w-full whitespace-normal"
                    />
                  }>
                  Edit {name}
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-4">
                  <FeatureDisplayForm item={item} media={media} />
                </CollapsibleContent>
              </Collapsible>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function Features({
  items,
  ...context
}: Context & { items: Feature[] }) {
  const [order, setOrder] = useState(
    items
      .filter(
        (row) =>
          ![
            'opening_cover',
            'hero',
            'footer',
            'smart_rsvp',
            'cash_fund_registry',
            'faq',
          ].includes(row.feature_key),
      )
      .map((row) => row.id),
  );
  const rows = order.flatMap((id) => items.filter((row) => row.id === id));
  const visibility = (item: Feature) => (
    <FeatureVisibilitySwitch
      weddingId={context.media.weddingId}
      item={item}
      owner={context.owner}
      showStatusBadge
    />
  );
  function fixed(key: string) {
    const item = items.find((row) => row.feature_key === key);
    const name = FEATURE_NAMES[key] ?? key;
    return (
      item && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border p-3"
          key={key}>
          <strong>{name} · Fixed</strong>
          {visibility(item)}
        </div>
      )
    );
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle>Home order &amp; features</CardTitle>
        <CardDescription>
          Drag by the handle or use the arrows. Visibility changes save
          immediately. Edit titles, subtitles, and banners on each Feature page.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {fixed('opening_cover')}
        {fixed('hero')}
        <ReorderList
          title="Home sections"
          items={rows}
          label={(item) => FEATURE_NAMES[item.feature_key] ?? item.feature_key}
          onChange={(next) => setOrder(next.map((item) => item.id))}>
          {visibility}
        </ReorderList>
        {fixed('footer')}
        <Save
          label="Home order"
          submit={() =>
            saveContent(context.media.weddingId, {
              order: rows.map((row) => row.feature_key),
            })
          }
        />
        <h2 className="font-heading mt-4 text-xl">Dedicated pages</h2>
        {['smart_rsvp', 'cash_fund_registry', 'faq'].map(fixed)}
      </CardContent>
    </Card>
  );
}
