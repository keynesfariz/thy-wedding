'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { usePhoto } from '@/components/media-upload';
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
import { FieldGroup } from '@/components/ui/field';
import { saveContent } from '@/lib/content/actions';
import {
  FEATURE_NAMES,
  FEATURE_PAGE_NAMES,
  hasSubpageBanner,
} from '@/lib/content/feature-meta';
import type { Tables } from '@/lib/supabase/database.types';
import { Photo, Save, TextField, Toggle, type Media } from './fields';

type Feature = Tables<'wedding_features'>;

export function FeatureDisplayForm({
  item,
  media,
}: {
  item: Feature;
  media: Media;
}) {
  const feature = item.feature_key;
  const name = FEATURE_NAMES[feature] ?? feature;
  const page = FEATURE_PAGE_NAMES[feature];
  const subpage = hasSubpageBanner(feature);

  const [title, setTitle] = useState(item.display_title);
  const [subtitle, setSubtitle] = useState(item.subtitle);
  const [nav, setNav] = useState(item.nav_label);
  const [banner, setBanner] = usePhoto(item.banner_media_id);
  const [show, setShow] = useState(item.show_banner);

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
    <FieldGroup className="gap-4">
      <TextField
        label={`${name} display title`}
        value={title}
        onChange={setTitle}
        maxLength={120}
      />
      <TextField
        label={`${name} subtitle`}
        value={subtitle}
        onChange={setSubtitle}
        maxLength={280}
      />
      {page && (
        <TextField
          label={`${page} navigation label`}
          value={nav}
          onChange={setNav}
          maxLength={40}
        />
      )}
      {subpage && (
        <>
          <Toggle
            label={`Show ${page} banner`}
            checked={show}
            onChange={setShow}
          />
          <Photo
            media={media}
            category="page_banner"
            label={`${page} banner`}
            id={banner}
            onChange={setBanner}
          />
        </>
      )}
      <Save label={name} submit={save} />
    </FieldGroup>
  );
}

export function FeatureDisplaySettings({
  item,
  media,
  title = 'Display & page settings',
}: {
  item: Feature | null;
  media: Media;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  if (!item) return null;

  const subpage = hasSubpageBanner(item.feature_key);
  const page = FEATURE_PAGE_NAMES[item.feature_key];
  const description = subpage
    ? 'Customize display title, subtitle, navigation label, and subpage banner.'
    : page
      ? 'Customize display title, subtitle, and navigation label.'
      : 'Customize the display title and subtitle shown on your invitation.';

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card className="gap-0 py-0">
        <CardHeader className="flex flex-row items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <CardTitle className="text-sm font-medium">{title}</CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
          <CollapsibleTrigger
            render={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="shrink-0 gap-1.5"
              />
            }>
            <span>{title}</span>
            <ChevronDown
              className="size-3.5 transition-transform in-data-open:rotate-180 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </CollapsibleTrigger>
        </CardHeader>
        <CollapsibleContent>
          <CardContent className="border-t p-4">
            <FeatureDisplayForm item={item} media={media} />
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
