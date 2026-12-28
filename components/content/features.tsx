'use client';

import type { Tables } from '@/lib/supabase/database.types';
import { FEATURE_NAMES } from '@/lib/content/feature-meta';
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
import { type Media } from './fields';
import { HomeOrder } from './home-order';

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
  media,
  owner,
}: Context & { items: Feature[] }) {
  return <HomeOrder items={items} weddingId={media.weddingId} owner={owner} />;
}
