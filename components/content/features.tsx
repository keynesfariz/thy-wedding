'use client';
import { usePhoto } from '@/components/media-upload';
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import type { Tables } from '@/lib/supabase/database.types';

import { saveContent } from '@/lib/content/actions';
import { ReorderList } from '@/components/reorder-list';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardDescription,
} from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { Photo, TextField, Toggle, Save, type Media } from './fields';

const pages: Record<string, string> = {
  hero: 'Home',
  occasions: 'Events',
  smart_rsvp: 'RSVP',
  cash_fund_registry: 'Gifts',
  faq: 'FAQ',
};
const names: Record<string, string> = {
  ...pages,
  hero: 'Hero',
  opening_cover: 'Opening cover',
  couple_intro: 'Couple introduction',
  entourage: 'Entourage',
  countdown: 'Countdown',
  footer: 'Footer',
  love_story: 'Love Story',
  photo_gallery: 'Photo Gallery',
  video_embed: 'Video',
  wishes: 'Wishes',
};
type Feature = Tables<'wedding_features'>;
type Context = { media: Media; owner: boolean };
function FeatureEditor({ item, media, owner }: Context & { item: Feature }) {
  const { feature_key: feature, billing_status } = item;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const name = names[feature];
  const locked = item.is_paid_feature && !owner;
  async function toggle(enabled: boolean) {
    setBusy(true);
    try {
      setError(await saveContent(media.weddingId, { feature, enabled }));
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{billing_status}</Badge>
        {locked && <Badge variant="outline">Owner only</Badge>}
        <Toggle
          label={'Show ' + name}
          disabled={locked || busy}
          checked={item.enabled}
          onChange={toggle}
        />
      </div>
      <span role="alert">{error}</span>
      <Metadata item={item} media={media} />
    </div>
  );
}
function Metadata({ item, media }: { item: Feature; media: Media }) {
  const feature = item.feature_key;
  const name = names[feature];
  const page = pages[feature];
  const [title, setTitle] = useState(item.display_title);
  const [subtitle, setSubtitle] = useState(item.subtitle);
  const [nav, setNav] = useState(item.nav_label);
  const [banner, setBanner] = usePhoto(item.banner_media_id);
  const [show, setShow] = useState(item.show_banner);
  const subpage = page && feature !== 'hero';
  function save() {
    const fields = {
      feature,
      display_title: title,
      subtitle,
      ...(page ? { nav_label: nav } : {}),
      ...(subpage ? { show_banner: show, banner_media_id: banner } : {}),
    };
    return saveContent(media.weddingId, fields);
  }
  return (
    <Collapsible>
      <CollapsibleTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="h-auto min-h-9 max-w-full whitespace-normal"
          />
        }>
        Edit {name}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <FieldGroup className="mt-4 gap-4">
          <TextField
            label={name + ' display title'}
            value={title}
            onChange={setTitle}
            maxLength={120}
          />
          <TextField
            label={name + ' subtitle'}
            value={subtitle}
            onChange={setSubtitle}
            maxLength={280}
          />
          {page && (
            <TextField
              label={page + ' navigation label'}
              value={nav}
              onChange={setNav}
              maxLength={40}
            />
          )}
          {subpage && (
            <>
              <Toggle
                label={'Show ' + page + ' banner'}
                checked={show}
                onChange={setShow}
              />
              <Photo
                media={media}
                category="page_banner"
                label={page + ' banner'}
                id={banner}
                onChange={setBanner}
              />
            </>
          )}
          <Save label={name} submit={save} />
        </FieldGroup>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function FeatureSettingsCard({
  item,
  media,
  owner,
  title = 'Visibility & display',
}: Context & { item: Feature | null; title?: string }) {
  if (!item) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <FeatureEditor item={item} media={media} owner={owner} />
      </CardContent>
    </Card>
  );
}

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
        {ordered.map((item) => (
          <div
            className="flex flex-col gap-3 border p-3"
            key={item.feature_key}>
            <strong>{names[item.feature_key]}</strong>
            <FeatureEditor item={item} media={media} owner={owner} />
          </div>
        ))}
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
  const editor = (item: Feature) => <FeatureEditor {...context} item={item} />;
  function fixed(key: string) {
    const item = items.find((row) => row.feature_key === key);
    return (
      item && (
        <div className="flex flex-col gap-3 border p-3" key={key}>
          <strong>{names[key]} · Fixed</strong>
          {editor(item)}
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
          immediately.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {fixed('opening_cover')}
        {fixed('hero')}
        <ReorderList
          title="Home sections"
          items={rows}
          label={(item) => names[item.feature_key]}
          onChange={(next) => setOrder(next.map((item) => item.id))}>
          {editor}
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
