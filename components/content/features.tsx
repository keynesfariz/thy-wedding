'use client';

import type { Tables } from '@/lib/supabase/database.types';
import { FEATURE_NAMES } from '@/lib/content/feature-meta';
import { Card, CardContent } from '@/components/ui/card';
import { FeatureCopyDialog } from './feature-display-settings';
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
      <CardContent>
        <ul className="divide-y">
          {ordered.map((item) => (
            <li
              key={item.feature_key}
              className="flex min-h-17 items-center gap-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{FEATURE_NAMES[item.feature_key]}</p>
                {item.display_title?.trim() && (
                  <p className="text-muted-foreground truncate">
                    {item.display_title}
                  </p>
                )}
              </div>
              <FeatureCopyDialog item={item} media={media} />
              <FeatureVisibilitySwitch
                weddingId={media.weddingId}
                item={item}
                owner={owner}
                hideLabel
              />
            </li>
          ))}
        </ul>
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
