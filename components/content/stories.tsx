'use client';
import { usePhoto, useSharingImage } from '@/components/media-upload';
import { useState } from 'react';
import type { z } from 'zod';
import { quote } from '@/lib/content/schema';
import { saveContent } from '@/lib/content/actions';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { Photo, TextField, Toggle, Save, type Media } from './fields';
import type { Tables } from '@/lib/supabase/database.types';

type CoverData = Pick<
  Tables<'weddings'>,
  | 'logo_media_id'
  | 'hero_media_id'
  | 'og_image_media_id'
  | 'logo_adapt_monochrome'
>;
function Cover({
  data,
  media,
  initial,
}: {
  data: CoverData;
  media: Media;
  initial: z.infer<typeof quote>;
}) {
  const [hero, setHero] = usePhoto(data.hero_media_id);
  const [logo, setLogo] = usePhoto(data.logo_media_id);
  const preview = useSharingImage(data.og_image_media_id);
  const [adapt, setAdapt] = useState(data.logo_adapt_monochrome);
  const [text, setText] = useState(initial?.text ?? '');
  const [attribution, setAttribution] = useState(initial?.attribution);
  function save() {
    return saveContent(media.weddingId, {
      hero_media_id: hero,
      logo_media_id: logo,
      ...preview.changes,
      logo_adapt_monochrome: adapt,
      quote: text || attribution ? { text, attribution } : null,
    });
  }
  return (
    <FieldGroup className="gap-4">
      <Photo
        media={media}
        category="hero"
        label="hero photo"
        id={hero}
        onChange={setHero}
      />
      <Photo
        media={media}
        category="og_image"
        label="social preview"
        id={preview.id}
        onChange={preview.select}
      />
      <Photo
        media={media}
        category="logo"
        label="logo"
        id={logo}
        onChange={setLogo}
      />
      <Toggle
        label="Adapt monochrome logo to theme color"
        checked={adapt}
        onChange={setAdapt}
      />
      <TextField multiline label="Quote" value={text} onChange={setText} />
      <TextField
        label="Attribution (optional)"
        value={attribution}
        onChange={setAttribution}
      />
      <Save label="Cover & quote" submit={save} />
    </FieldGroup>
  );
}
export function Section<T>({
  title,
  result,
  children,
}: {
  title: string;
  result: z.ZodSafeParseResult<T>;
  children: (value: T) => React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {result.success ? (
          children(result.data)
        ) : (
          <p role="alert">
            Could not load this section. Your existing data is unchanged.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
export function HeroBrandingSection({
  data,
  media,
}: {
  data: CoverData & Pick<Tables<'weddings'>, 'quote'>;
  media: Media;
}) {
  return (
    <Section
      title="Hero, Wedding Logo & quote"
      result={quote.safeParse(data.quote)}>
      {(initial) => <Cover data={data} initial={initial} media={media} />}
    </Section>
  );
}
